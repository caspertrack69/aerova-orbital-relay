/**
 * Repeatable public-API scenarios used to compare the refactor with the shipped
 * v1 model. Controllers submit ordinary controls; they never mutate run state.
 */
export const SCENARIOS = Object.freeze({
  idle: () => ({}),
  steerAndCoast: (_run, frame) => {
    const cycle = frame % 720;
    return {
      right: cycle < 100,
      up: cycle >= 180 && cycle < 270,
      left: cycle >= 360 && cycle < 490,
      down: cycle >= 540 && cycle < 650,
      boost: frame > 600 && frame % 900 < 70,
    };
  },
  sustainedBoost: () => ({ boost: true }),
});

const CHECKPOINT_FRAMES = new Set([1, 480, 481, 720, 1800, 2580, 2581, 4320]);

function scalarState(run) {
  return Object.fromEntries(
    Object.entries(run).filter(([key]) => key !== 'entities' && key !== 'events'),
  );
}

export function captureTranscript(simulation, controller) {
  const run = simulation.createRun();
  const checkpoints = [];
  const events = [];
  let frame = 0;

  while (!run.outcome && frame < 4800) {
    frame += 1;
    const emitted = simulation.advance(run, 1 / 60, controller(run, frame));
    for (const event of emitted) {
      events.push({ frame, ...event });
    }
    if (CHECKPOINT_FRAMES.has(frame)) {
      checkpoints.push({ frame, ...scalarState(run) });
    }
  }

  return {
    frames: frame,
    checkpoints,
    events,
    final: scalarState(run),
    result: simulation.snapshot(run),
    resolved: run.entities.filter((entity) => entity.resolved).map((entity) => entity.id),
  };
}
