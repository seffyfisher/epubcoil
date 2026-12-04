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

// A concurrent rename or reorder must not hide chapters created on the other device.
export function mergeBook(local, remote, localTime, remoteTime) {
  const localWins = localTime > remoteTime;
  const preferred = localWins ? local : remote;
  const other = localWins ? remote : local;
  return {
    ...preferred,
    order: [...new Set([...preferred.order, ...other.order])],
  };
}
