function withoutTrailingSlash(value: string) {
  return value.replace(/\/+$/, '')
}

export const env = Object.freeze({
  apiUrl: withoutTrailingSlash(
    import.meta.env.VITE_API_URL ?? 'http://localhost:8080',
  ),
  keycloak: {
    url: withoutTrailingSlash(
      import.meta.env.VITE_KEYCLOAK_URL ?? 'http://localhost:8180',
    ),
    realm: import.meta.env.VITE_KEYCLOAK_REALM ?? 'trace',
    clientId: import.meta.env.VITE_KEYCLOAK_CLIENT_ID ?? 'trace-web',
  },
})
