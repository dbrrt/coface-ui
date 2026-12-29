export interface Sample {
  /** Epoch milliseconds. */
  at: number;
  value: number;
}

/** Shortens a long series to about `limit` samples. Each bucket keeps its lowest and highest one, so spikes survive. */
export function thin(samples: Sample[], limit = 240): Sample[] {
  if (samples.length <= limit) return samples;
  const size = Math.ceil((samples.length - 2) / Math.max(1, Math.floor((limit - 2) / 2)));
  const result = [samples[0]!];
  for (let from = 1; from < samples.length - 1; from += size) {
    const bucket = samples.slice(from, Math.min(from + size, samples.length - 1));
    let low = bucket[0]!;
    let high = bucket[0]!;
    for (const sample of bucket) {
      if (sample.value < low.value) low = sample;
      if (sample.value > high.value) high = sample;
    }
    if (low === high) result.push(low);
    else result.push(...(low.at < high.at ? [low, high] : [high, low]));
  }
  result.push(samples[samples.length - 1]!);
  return result;
}

/** Index of the sample closest in time. */
export function nearest(samples: Sample[], at: number): number {
  let best = 0;
  samples.forEach((sample, index) => {
    if (Math.abs(sample.at - at) < Math.abs(samples[best]!.at - at)) best = index;
  });
  return best;
}

/** The next round number at or above a value, for the top of an axis. */
export function niceMax(value: number): number {
  if (!(value > 0)) return 1;
  const unit = 10 ** Math.floor(Math.log10(value));
  return ([1, 2, 5, 10].find((step) => step * unit >= value) ?? 10) * unit;
}
