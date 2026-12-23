// -----------------------------------------------------------------------------
// Every text the container produces, in the four languages of the Gladys
// interface. German says "du", Spanish says "usted" (maintainer's choice).
// Brands and product names (MeshCentral, MeshAgent, Wake-on-LAN) are not
// translated.
//
// The feature names are frozen by Gladys when the user adds the device: they
// follow the `language` of the configuration at that moment.
// Placeholders are written {name} and filled by format().
// -----------------------------------------------------------------------------

/** Feature names, by language. */
export const NAMES = {
  en: {
    online: 'Online',
    session: 'User session open',
    users: 'Logged-in users',
    os: 'Operating system',
    lastSeen: 'Last seen',
    uptime: 'Uptime',
    computersOnline: 'Computers online',
    computersOffline: 'Computers offline',
  },
  fr: {
    online: 'En ligne',
    session: 'Session utilisateur ouverte',
    users: 'Utilisateurs connectés',
    os: "Système d'exploitation",
    lastSeen: 'Vu pour la dernière fois',
    uptime: 'Temps de fonctionnement',
    computersOnline: 'Ordinateurs en ligne',
    computersOffline: 'Ordinateurs hors ligne',
  },
  de: {
    online: 'Online',
    session: 'Benutzersitzung offen',
    users: 'Angemeldete Benutzer',
    os: 'Betriebssystem',
    lastSeen: 'Zuletzt gesehen',
    uptime: 'Betriebszeit',
    computersOnline: 'Computer online',
    computersOffline: 'Computer offline',
  },
  es: {
    online: 'En línea',
    session: 'Sesión de usuario abierta',
    users: 'Usuarios conectados',
    os: 'Sistema operativo',
    lastSeen: 'Visto por última vez',
    uptime: 'Tiempo de actividad',
    computersOnline: 'Ordenadores en línea',
    computersOffline: 'Ordenadores fuera de línea',
  },
};

/** Values of the text features. */
export const VALUES = {
  nobody: { en: 'Nobody', fr: 'Personne', de: 'Niemand', es: 'Nadie' },
  now: { en: 'Now', fr: 'Maintenant', de: 'Jetzt', es: 'Ahora' },
};

/** Messages: connection status, action results, errors. */
export const TEXT = {
  notConfigured: {
    en: 'Fill in the MeshCentral address, the user name and the password.',
    fr: "Renseignez l'adresse de MeshCentral, le nom d'utilisateur et le mot de passe.",
    de: 'Gib die MeshCentral-Adresse, den Benutzernamen und das Passwort ein.',
    es: 'Introduzca la dirección de MeshCentral, el nombre de usuario y la contraseña.',
  },
  unreachable: {
    en: 'MeshCentral unreachable: {reason}',
    fr: 'MeshCentral injoignable : {reason}',
    de: 'MeshCentral nicht erreichbar: {reason}',
    es: 'MeshCentral inaccesible: {reason}',
  },
  initFailed: {
    en: 'Initialization failed, check the integration logs.',
    fr: "L'initialisation a échoué, consultez les journaux de l'intégration.",
    de: 'Die Initialisierung ist fehlgeschlagen, sieh in den Protokollen der Integration nach.',
    es: 'La inicialización ha fallado, consulte los registros de la integración.',
  },
  testOk: {
    en: 'Connected to MeshCentral: {computers} computers followed in {groups} group(s), {online} online.',
    fr: 'Connecté à MeshCentral : {computers} ordinateurs suivis dans {groups} groupe(s), {online} en ligne.',
    de: 'Mit MeshCentral verbunden: {computers} Computer in {groups} Gruppe(n) überwacht, {online} online.',
    es: 'Conectado a MeshCentral: {computers} ordenadores supervisados en {groups} grupo(s), {online} en línea.',
  },
  noGroup: {
    en: 'Connected, but no followed device group: check "Followed groups" and the rights of the account.',
    fr: 'Connecté, mais aucun groupe suivi : vérifiez « Groupes suivis » et les droits du compte.',
    de: 'Verbunden, aber keine überwachte Gerätegruppe: Prüfe „Überwachte Gruppen“ und die Rechte des Kontos.',
    es: 'Conectado, pero ningún grupo supervisado: compruebe «Grupos supervisados» y los permisos de la cuenta.',
  },
  actionsDisabled: {
    en: 'Power actions are off: turn on "Allow power actions" in the configuration.',
    fr: "Les actions d'alimentation sont désactivées : activez « Autoriser les actions d'alimentation » dans la configuration.",
    de: 'Energieaktionen sind ausgeschaltet: Schalte „Energieaktionen erlauben“ in der Konfiguration ein.',
    es: 'Las acciones de energía están desactivadas: active «Permitir las acciones de energía» en la configuración.',
  },
  notReady: {
    en: 'MeshCentral has not been read yet: try again in a minute.',
    fr: "MeshCentral n'a pas encore été lu : réessayez dans une minute.",
    de: 'MeshCentral wurde noch nicht gelesen: Versuche es in einer Minute erneut.',
    es: 'MeshCentral aún no se ha leído: vuelva a intentarlo en un minuto.',
  },
  noDevice: {
    en: 'Choose the computer.',
    fr: "Choisissez l'ordinateur.",
    de: 'Wähle den Computer.',
    es: 'Elija el ordenador.',
  },
  notComputer: {
    en: 'Choose a computer, not the MeshCentral summary.',
    fr: "Choisissez un ordinateur, pas l'appareil de synthèse MeshCentral.",
    de: 'Wähle einen Computer, nicht die MeshCentral-Übersicht.',
    es: 'Elija un ordenador, no el resumen de MeshCentral.',
  },
  unknownDevice: {
    en: 'This computer is not in MeshCentral any more, or not in a followed group.',
    fr: "Cet ordinateur n'est plus dans MeshCentral, ou pas dans un groupe suivi.",
    de: 'Dieser Computer ist nicht mehr in MeshCentral oder in keiner überwachten Gruppe.',
    es: 'Este ordenador ya no está en MeshCentral o no está en un grupo supervisado.',
  },
  offline: {
    en: '{device} is offline: its MeshAgent is not connected.',
    fr: "{device} est hors ligne : son MeshAgent n'est pas connecté.",
    de: '{device} ist offline: Sein MeshAgent ist nicht verbunden.',
    es: '{device} está fuera de línea: su MeshAgent no está conectado.',
  },
  noRight: {
    en: 'The MeshCentral account lacks the "{right}" right on the group {group}.',
    fr: "Le compte MeshCentral n'a pas le droit « {right} » sur le groupe {group}.",
    de: 'Dem MeshCentral-Konto fehlt das Recht „{right}“ in der Gruppe {group}.',
    es: 'La cuenta de MeshCentral no tiene el permiso «{right}» en el grupo {group}.',
  },
  alreadyOnline: {
    en: '{device} is already online: nothing to wake.',
    fr: '{device} est déjà en ligne : rien à réveiller.',
    de: '{device} ist schon online: Es gibt nichts zu wecken.',
    es: '{device} ya está en línea: no hay nada que despertar.',
  },
  wakeSent: {
    en: 'Wake-on-LAN sent to {device} through {relays} MeshAgent(s) and the server.',
    fr: 'Wake-on-LAN envoyé à {device} par {relays} MeshAgent(s) et le serveur.',
    de: 'Wake-on-LAN an {device} über {relays} MeshAgent(s) und den Server gesendet.',
    es: 'Wake-on-LAN enviado a {device} a través de {relays} MeshAgent(s) y el servidor.',
  },
  wakeNoMac: {
    en: 'MeshCentral knows no network card of {device}: it cannot wake it.',
    fr: 'MeshCentral ne connaît aucune carte réseau de {device} : il ne peut pas le réveiller.',
    de: 'MeshCentral kennt keine Netzwerkkarte von {device}: Es kann ihn nicht wecken.',
    es: 'MeshCentral no conoce ninguna tarjeta de red de {device}: no puede despertarlo.',
  },
  restartSent: {
    en: '{device} is restarting.',
    fr: '{device} redémarre.',
    de: '{device} startet neu.',
    es: '{device} se está reiniciando.',
  },
  shutdownSent: {
    en: '{device} is shutting down.',
    fr: "{device} s'éteint.",
    de: '{device} fährt herunter.',
    es: '{device} se está apagando.',
  },
  commandFailed: {
    en: 'MeshCentral refused the command: {reason}',
    fr: 'MeshCentral a refusé la commande : {reason}',
    de: 'MeshCentral hat den Befehl abgelehnt: {reason}',
    es: 'MeshCentral ha rechazado la orden: {reason}',
  },
};

/** Names of the MeshCentral rights, as its interface shows them (its translate.json). */
export const RIGHT_NAMES = {
  wake: {
    en: 'Wake Devices',
    fr: "Réveil d'appareils",
    de: 'Geräte wecken',
    es: 'Despertar Dispositivos',
  },
  resetOff: {
    en: 'Reset / Power Off',
    fr: 'Réinitialiser / Éteindre',
    de: 'Zurücksetzen / Ausschalten',
    es: 'Reiniciar / Apagar',
  },
};

/** Why MeshCentral could not be read, by kind of failure (src/meshcentral/errors.js). */
export const REASONS = {
  bad_url: {
    en: 'the address is not valid, e.g. https://mesh.example.com.',
    fr: "l'adresse n'est pas valide, par ex. https://mesh.example.com.",
    de: 'Die Adresse ist ungültig, z. B. https://mesh.example.com.',
    es: 'la dirección no es válida, p. ej. https://mesh.example.com.',
  },
  auth: {
    en: 'user name or password refused.',
    fr: "nom d'utilisateur ou mot de passe refusé.",
    de: 'Benutzername oder Passwort abgelehnt.',
    es: 'nombre de usuario o contraseña rechazados.',
  },
  two_factor: {
    en: 'this account uses two-factor authentication: use a login token instead.',
    fr: 'ce compte utilise la double authentification : utilisez plutôt un jeton de connexion.',
    de: 'Dieses Konto nutzt Zwei-Faktor-Authentifizierung: Nutze stattdessen ein Login-Token.',
    es: 'esta cuenta usa la autenticación de dos factores: use en su lugar un token de inicio de sesión.',
  },
  banned: {
    en: 'MeshCentral blocks this address or account after too many failed logins: wait, then test again.',
    fr: "MeshCentral bloque cette adresse ou ce compte après trop d'échecs : patientez, puis testez à nouveau.",
    de: 'MeshCentral sperrt diese Adresse oder dieses Konto nach zu vielen Fehlversuchen: Warte und teste dann erneut.',
    es: 'MeshCentral bloquea esta dirección o cuenta tras demasiados intentos fallidos: espere y vuelva a probar.',
  },
  no_tools: {
    en: 'this account may not use MeshCentral tools: remove its "No tools" restriction.',
    fr: "ce compte n'a pas le droit d'utiliser les outils MeshCentral : retirez sa restriction « No tools ».",
    de: 'Dieses Konto darf keine MeshCentral-Werkzeuge nutzen: Entferne seine Einschränkung „No tools“.',
    es: 'esta cuenta no puede usar las herramientas de MeshCentral: quite su restricción «No tools».',
  },
  address_not_allowed: {
    en: 'MeshCentral does not allow logins from the address of Gladys: add it to the allowed addresses of the server.',
    fr: "MeshCentral n'autorise pas les connexions depuis l'adresse de Gladys : ajoutez-la aux adresses autorisées du serveur.",
    de: 'MeshCentral erlaubt keine Anmeldung von der Adresse von Gladys: Füge sie den erlaubten Adressen des Servers hinzu.',
    es: 'MeshCentral no permite inicios de sesión desde la dirección de Gladys: añádala a las direcciones permitidas del servidor.',
  },
  certificate: {
    en: 'certificate refused: turn on "Accept a self-signed certificate".',
    fr: 'certificat refusé : activez « Accepter un certificat auto-signé ».',
    de: 'Zertifikat abgelehnt: Schalte „Selbstsigniertes Zertifikat akzeptieren“ ein.',
    es: 'certificado rechazado: active «Aceptar un certificado autofirmado».',
  },
  not_meshcentral: {
    en: 'this address does not answer like a MeshCentral server.',
    fr: 'cette adresse ne répond pas comme un serveur MeshCentral.',
    de: 'Diese Adresse antwortet nicht wie ein MeshCentral-Server.',
    es: 'esta dirección no responde como un servidor MeshCentral.',
  },
  network: {
    en: 'no answer, check the address and the port.',
    fr: "pas de réponse, vérifiez l'adresse et le port.",
    de: 'Keine Antwort, prüfe Adresse und Port.',
    es: 'sin respuesta, compruebe la dirección y el puerto.',
  },
  timeout: {
    en: 'MeshCentral did not answer in time.',
    fr: "MeshCentral n'a pas répondu à temps.",
    de: 'MeshCentral hat nicht rechtzeitig geantwortet.',
    es: 'MeshCentral no ha respondido a tiempo.',
  },
  refused: {
    en: 'unexpected answer ({detail}).',
    fr: 'réponse inattendue ({detail}).',
    de: 'Unerwartete Antwort ({detail}).',
    es: 'respuesta inesperada ({detail}).',
  },
};

/** Short texts of the dashboard widget. */
export const WIDGET_TEXT = {
  online: { en: 'Online', fr: 'En ligne', de: 'Online', es: 'En línea' },
  offline: { en: 'Offline', fr: 'Hors ligne', de: 'Offline', es: 'Fuera de línea' },
  sessions: { en: 'Sessions', fr: 'Sessions', de: 'Sitzungen', es: 'Sesiones' },
  allOnline: {
    en: 'Every computer is online',
    fr: 'Tous les ordinateurs sont en ligne',
    de: 'Alle Computer sind online',
    es: 'Todos los ordenadores están en línea',
  },
  noDevice: {
    en: 'No computer in the followed groups.',
    fr: 'Aucun ordinateur dans les groupes suivis.',
    de: 'Kein Computer in den überwachten Gruppen.',
    es: 'Ningún ordenador en los grupos supervisados.',
  },
  notConfigured: {
    en: 'Configure the integration first.',
    fr: "Configurez d'abord l'intégration.",
    de: 'Konfiguriere zuerst die Integration.',
    es: 'Configure primero la integración.',
  },
  waiting: {
    en: 'Waiting for the first reading of MeshCentral.',
    fr: 'En attente de la première lecture de MeshCentral.',
    de: 'Warte auf das erste Auslesen von MeshCentral.',
    es: 'Esperando la primera lectura de MeshCentral.',
  },
};

/** Locales used to write a date, by language. */
export const LOCALES = { en: 'en-GB', fr: 'fr-FR', de: 'de-DE', es: 'es-ES' };

/**
 * Fill the {placeholders} of a text.
 * @param {string} template
 * @param {Record<string, string|number>} [vars]
 */
export function format(template, vars = {}) {
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    vars[key] === undefined ? match : String(vars[key]),
  );
}

/**
 * One text of a table in one language (English when the language is unknown).
 * @param {Record<string, string>} entry
 * @param {string} language
 * @param {Record<string, string|number>} [vars]
 */
export function pick(entry, language, vars) {
  return format(entry[language] ?? entry.en, vars);
}

/**
 * A multi-language object from a table entry, placeholders filled.
 * @param {Record<string, string>} entry
 * @param {Record<string, string|number> | ((lang: string) => Record<string, string|number>)} [vars]
 */
export function localized(entry, vars = {}) {
  return Object.fromEntries(
    Object.entries(entry).map(([lang, template]) => [
      lang,
      format(template, typeof vars === 'function' ? vars(lang) : vars),
    ]),
  );
}

/**
 * The reason of a failure, as a multi-language object.
 * @param {Error & { kind?: string, detail?: string }} err
 */
export function reasonOf(err) {
  const entry = REASONS[err?.kind] ?? REASONS.refused;
  return localized(entry, { detail: err?.detail ?? err?.message ?? '-' });
}

/**
 * A message with a {reason} placeholder, as a multi-language object.
 * @param {Record<string, string>} entry
 * @param {Error} err
 */
export function withReason(entry, err) {
  const reason = reasonOf(err);
  return localized(entry, (lang) => ({ reason: reason[lang] }));
}
