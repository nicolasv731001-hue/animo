'use strict';
// Point d'entrée : restaure d'abord la sauvegarde GitHub (si configurée), puis démarre la plateforme (app.js).
const backup = require('./backup.js');
backup.restore().catch(() => {}).finally(() => {
  require('./app.js');
  backup.watch();
});
