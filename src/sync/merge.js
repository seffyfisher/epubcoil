export function mergeChapter(local, remote, localTime, remoteTime) {
  if (JSON.stringify(local) === JSON.stringify(remote))
    return { current: remote };
  const localWins = localTime > remoteTime;
  return {
    current: localWins ? local : remote,
    other: localWins ? remote : local,
    localWins,
  };
}
