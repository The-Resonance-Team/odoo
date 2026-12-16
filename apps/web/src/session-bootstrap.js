// The Odoo web client reads the session from the global set by the server
// before any module loads (session.js deletes it on first read).
//
// The rewrite's API will provide the session; until then the client boots with
// the dev defaults below. Never keep real credentials here: the API session
// endpoint will replace this object.
globalThis.odoo ||= {};
globalThis.odoo.__session_info__ ||= {
  db: 'odoo',
  uid: 1,
  user_id: [1, 'Administrator'],
  name: 'Administrator',
  username: 'admin',
  partner_id: 1,
  is_admin: true,
  is_system_user: true,
  group_ids: [],
  server_version: '20.0',
  server_version_info: [20, 0, 0, 'final', 0, ''],
  user_settings: {},
  user_companies: { allowed_companies: {}, current_company: 1 },
  web_tours: [],
};
