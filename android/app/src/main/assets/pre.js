/* Fonctions de la tablette pour la page du jeu, ajoutées par l'application. */
(function () {
  var token = '%TOKEN%';
  var native = window.PPNative;
  var waiting = {};
  var next = 0;

  function call(method, args) {
    return JSON.parse(native.call(token, method, JSON.stringify(args || {})));
  }

  window.__ppHttp = function (id, status, body) {
    var done = waiting[id];
    delete waiting[id];
    if (done) done(status, body);
  };

  window.PPN = {
    gamesBase: '%JEUX%',
    call: call,
    /* le serveur de la maison est joint par l'application, pas par la page */
    fetch: function (path, opts) {
      var o = opts || {};
      return new Promise(function (resolve, reject) {
        var id = String(++next);
        waiting[id] = function (status, body) {
          if (!status) { reject(new TypeError('serveur injoignable')); return; }
          resolve({
            ok: status >= 200 && status < 300,
            status: status,
            text: function () { return Promise.resolve(body); },
            json: function () { return Promise.resolve().then(function () { return JSON.parse(body); }); }
          });
        };
        var sent = call('http', {
          id: id, method: o.method || 'GET', path: String(path).replace(/^\./, ''), body: o.body || null
        });
        if (sent !== true) { delete waiting[id]; reject(new TypeError('adresse refusée')); }
      });
    }
  };

  /* la voix passe par la synthèse vocale d'Android */
  function Utterance(text) { this.text = text; this.rate = 1; this.pitch = 1; }
  var synth = {
    getVoices: function () { return []; },
    speak: function (u) { call('speak', { text: String(u.text), rate: u.rate, pitch: u.pitch }); },
    cancel: function () { call('stopSpeak'); },
    onvoiceschanged: null
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  window.SpeechSynthesisUtterance = Utterance;

  /* affichages web anciens (avant Chrome 69) */
  if (!Array.prototype.flat) {
    Object.defineProperty(Array.prototype, 'flat', { value: function () { return [].concat.apply([], this); } });
    Object.defineProperty(Array.prototype, 'flatMap', { value: function (f) { return this.map(f).flat(); } });
  }
})();
