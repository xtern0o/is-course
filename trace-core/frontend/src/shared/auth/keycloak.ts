import Keycloak from 'keycloak-js'
import type { KeycloakLoginOptions, KeycloakLogoutOptions } from 'keycloak-js'
import { env } from '../config/env'

const keycloak = new Keycloak(env.keycloak)

let initialization: Promise<boolean> | undefined

export function initializeKeycloak() {
  initialization ??= keycloak.init({
    onLoad: 'check-sso',
    pkceMethod: 'S256',
    checkLoginIframe: false,
    silentCheckSsoFallback: false,
    silentCheckSsoRedirectUri: `${window.location.origin}/silent-check-sso.html`,
    scope: 'openid profile email',
  })

  return initialization
}

export async function getAccessToken(forceRefresh = false) {
  if (!keycloak.authenticated) return null

  await keycloak.updateToken(forceRefresh ? -1 : 30)
  return keycloak.token ?? null
}

export function login(options?: KeycloakLoginOptions) {
  return keycloak.login(options)
}

export function logout(options?: KeycloakLogoutOptions) {
  return keycloak.logout(options)
}

keycloak.onTokenExpired = () => {
  void getAccessToken(true).catch(() =>
    login({ redirectUri: window.location.href }),
  )
}
