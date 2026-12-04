/** Refuse any Docker endpoint that is not a local unix socket. */
export function localSocketPath(dockerHost: string | undefined): string {
  if (dockerHost === undefined || dockerHost === '') return '/var/run/docker.sock';
  const match = /^unix:\/\/(\/\S+\.sock)$/.exec(dockerHost);
  if (!match?.[1]) throw new Error('the Docker endpoint is not a local unix socket');
  return match[1];
}
