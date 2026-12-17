const graphs = new WeakMap<HTMLAudioElement, { context: AudioContext; gain: GainNode }>();

// A media element can only be wired into one MediaElementSource, so the graph is cached per element.
export function applyPlaybackGain(audio: HTMLAudioElement, gain: number): void {
  const value = Number.isFinite(gain) && gain > 0 ? gain : 1;
  let graph = graphs.get(audio);
  if (!graph) {
    if (typeof AudioContext === "undefined") {
      audio.volume = Math.min(1, value);
      return;
    }
    const context = new AudioContext();
    const node = context.createGain();
    context.createMediaElementSource(audio).connect(node).connect(context.destination);
    graph = { context, gain: node };
    graphs.set(audio, graph);
  }
  graph.gain.gain.value = value;
  void resumePlayback(audio);
}

export function resumePlayback(audio: HTMLAudioElement): void {
  const graph = graphs.get(audio);
  if (graph?.context.state === "suspended") {
    void graph.context.resume();
  }
}
