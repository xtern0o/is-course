import { readFileSync, writeFileSync } from 'node:fs'

const origin = new URL(process.argv[2])
if (origin.protocol !== 'https:' || origin.href !== `${origin.origin}/`) {
  throw new Error('Expected the HTTPS origin of TRACE')
}

const realm = JSON.parse(readFileSync('trace-realm.json', 'utf8'))
delete realm.users
realm.clients = realm.clients.filter(({ clientId }) => clientId !== 'trace-provision')
const web = realm.clients.find(({ clientId }) => clientId === 'trace-web')
web.redirectUris = [origin.origin, `${origin.origin}/*`]
web.webOrigins = [origin.origin]
web.attributes['post.logout.redirect.uris'] = `${origin.origin}/*`

writeFileSync('trace-realm.production.json', JSON.stringify(realm, null, 2))
