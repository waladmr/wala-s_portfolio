export class RealtimeClient {
  constructor() {}
  setAuth() { return Promise.resolve(); }
  channel() { throw new Error('realtime indisponible'); }
  getChannels() { return []; }
  removeChannel() { return Promise.resolve('ok'); }
  removeAllChannels() { return Promise.resolve([]); }
}
