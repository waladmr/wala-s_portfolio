package tn.yousfi.academy;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.EOFException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URI;
import java.security.SecureRandom;
import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLParameters;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.SSLSocketFactory;

class Direct extends Thread {
    interface Ecoute { void connecte(); void recu(String message); void coupe(); }

    static final int BATTEMENT = 25000, MAX = 200000;
    final String url, apikey, sujet;
    final Ecoute ecoute;
    final SecureRandom hasard = new SecureRandom();
    final Object attente = new Object();
    volatile boolean fini, relance, joint;
    volatile Socket prise;
    volatile long dernierRecu;

    Direct(String url, String apikey, String sujet, Ecoute ecoute) {
        super("ya-direct");
        setDaemon(true);
        this.url = url;
        this.apikey = apikey;
        this.sujet = sujet;
        this.ecoute = ecoute;
    }

    void arreter() {
        fini = true;
        fermer();
        synchronized (attente) { attente.notifyAll(); }
    }

    void reessayer() {
        relance = true;
        if (prise != null && System.currentTimeMillis() - dernierRecu > 2 * BATTEMENT) fermer();
        synchronized (attente) { attente.notifyAll(); }
    }

    void fermer() {
        final Socket s = prise;
        prise = null;
        if (s != null) new Thread() { public void run() { try { s.close(); } catch (Exception ignore) { } } }.start();
    }

    @Override
    public void run() {
        long pause = 2000;
        while (!fini) {
            joint = false;
            try { session(); } catch (Exception ignore) { }
            fermer();
            if (fini) return;
            ecoute.coupe();
            pause = joint ? 2000 : Math.min(pause * 2, 120000);
            synchronized (attente) {
                if (!relance && !fini) try { attente.wait(pause + hasard.nextInt(1500)); } catch (InterruptedException e) { return; }
                if (relance) { relance = false; pause = 2000; }
            }
        }
    }

    void session() throws Exception {
        URI u = new URI(url);
        boolean sur = "https".equals(u.getScheme());
        int port = u.getPort() > 0 ? u.getPort() : sur ? 443 : 80;
        Socket s = new Socket();
        prise = s;
        s.connect(new InetSocketAddress(u.getHost(), port), 15000);
        if (sur) {
            SSLSocket t = (SSLSocket) ((SSLSocketFactory) SSLSocketFactory.getDefault()).createSocket(s, u.getHost(), port, true);
            t.setSoTimeout(15000);
            boolean verifie = false;
            try {
                SSLParameters p = t.getSSLParameters();
                p.setEndpointIdentificationAlgorithm("HTTPS");
                t.setSSLParameters(p);
                verifie = true;
            } catch (NoSuchMethodError ignore) { }
            t.startHandshake();
            if (!verifie && !HttpsURLConnection.getDefaultHostnameVerifier().verify(u.getHost(), t.getSession())) throw new IOException("certificat");
            s = t;
            prise = t;
        }
        if (fini) return;
        s.setSoTimeout(BATTEMENT);
        InputStream in = new BufferedInputStream(s.getInputStream());
        OutputStream out = s.getOutputStream();
        byte[] k = new byte[16];
        hasard.nextBytes(k);
        out.write(("GET /realtime/v1/websocket?apikey=" + apikey + "&vsn=1.0.0 HTTP/1.1\r\nHost: " + u.getHost() + "\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: "
                + base64(k) + "\r\nSec-WebSocket-Version: 13\r\n\r\n").getBytes("UTF-8"));
        out.flush();
        String statut = ligne(in);
        if (!statut.contains(" 101")) throw new IOException(statut);
        while (!ligne(in).isEmpty()) { }
        dernierRecu = System.currentTimeMillis();
        envoyer(out, 1, "{\"topic\":\"realtime:" + sujet + "\",\"event\":\"phx_join\",\"ref\":\"1\",\"join_ref\":\"1\",\"payload\":{\"config\":{\"broadcast\":{\"ack\":false,\"self\":false},\"presence\":{\"key\":\"\"},\"postgres_changes\":[],\"private\":false}}}");
        long battement = System.currentTimeMillis();
        int ref = 2;
        ByteArrayOutputStream message = new ByteArrayOutputStream();
        while (!fini) {
            long reste = battement + BATTEMENT - System.currentTimeMillis();
            if (reste <= 0) {
                if (System.currentTimeMillis() - dernierRecu > 2 * BATTEMENT + 10000) return;
                envoyer(out, 1, "{\"topic\":\"phoenix\",\"event\":\"heartbeat\",\"payload\":{},\"ref\":\"" + (ref++) + "\"}");
                battement = System.currentTimeMillis();
                continue;
            }
            in.mark(1);
            int a;
            s.setSoTimeout((int) Math.max(1, reste));
            try { a = in.read(); } catch (java.net.SocketTimeoutException e) { continue; }
            if (a < 0) return;
            s.setSoTimeout(15000);
            int b = octet(in), type = a & 15;
            long n = b & 127;
            if (n == 126) n = (octet(in) << 8) | octet(in);
            else if (n == 127) { n = 0; for (int i = 0; i < 8; i++) n = (n << 8) | octet(in); }
            if (n < 0 || n + message.size() > MAX || (b & 128) != 0) throw new IOException("trame");
            byte[] corps = new byte[(int) n];
            for (int lu = 0; lu < corps.length; ) { int r = in.read(corps, lu, corps.length - lu); if (r < 0) throw new EOFException(); lu += r; }
            dernierRecu = System.currentTimeMillis();
            if (type == 8) return;
            if (type == 9) { trame(out, 10, corps); continue; }
            if (type > 2) continue;
            message.write(corps, 0, corps.length);
            if ((a & 128) == 0) continue;
            String texte = message.toString("UTF-8");
            message.reset();
            if (texte.contains("\"phx_reply\"") && texte.contains("\"ref\":\"1\"")) {
                if (!texte.contains("\"status\":\"ok\"")) throw new IOException(texte);
                joint = true;
                ecoute.connecte();
            } else if (texte.contains("\"event\":\"phx_close\"") || texte.contains("\"event\":\"phx_error\"")) return;
            else if (texte.contains("\"event\":\"broadcast\"")) ecoute.recu(texte);
        }
    }

    static int octet(InputStream in) throws IOException { int c = in.read(); if (c < 0) throw new EOFException(); return c; }

    static String ligne(InputStream in) throws IOException {
        StringBuilder b = new StringBuilder();
        for (int c; (c = octet(in)) != '\n'; ) { if (c != '\r') b.append((char) c); if (b.length() > 8000) throw new IOException("entête"); }
        return b.toString();
    }

    void envoyer(OutputStream out, int type, String texte) throws IOException { trame(out, type, texte.getBytes("UTF-8")); }

    void trame(OutputStream out, int type, byte[] corps) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        b.write(128 | type);
        if (corps.length < 126) b.write(128 | corps.length);
        else { b.write(128 | 126); b.write(corps.length >> 8); b.write(corps.length & 255); }
        byte[] m = new byte[4];
        hasard.nextBytes(m);
        b.write(m);
        for (int i = 0; i < corps.length; i++) b.write(corps[i] ^ m[i & 3]);
        out.write(b.toByteArray());
        out.flush();
    }

    static String base64(byte[] o) {
        String t = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < o.length; i += 3) {
            int v = (o[i] & 255) << 16 | (i + 1 < o.length ? (o[i + 1] & 255) << 8 : 0) | (i + 2 < o.length ? o[i + 2] & 255 : 0);
            b.append(t.charAt(v >> 18)).append(t.charAt(v >> 12 & 63)).append(i + 1 < o.length ? t.charAt(v >> 6 & 63) : '=').append(i + 2 < o.length ? t.charAt(v & 63) : '=');
        }
        return b.toString();
    }
}
