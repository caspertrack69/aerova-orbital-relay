/** Run every cleanup operation, then surface all failures to the application boundary. */
export function disposeAll(operations, message = 'Renderer cleanup failed.') {
  const errors = [];
  for (const operation of operations) {
    try {
      operation();
    } catch (error) {
      errors.push(error);
    }
  }
  if (errors.length) {
    throw new AggregateError(errors, message);
  }
}

/** Preserve the initialization error while still releasing partially created assets. */
export function cleanUpFailedInitialization(renderer, cause) {
  try {
    renderer.dispose();
  } catch (cleanupError) {
    throw new AggregateError(
      [cause, cleanupError],
      'Renderer initialization and cleanup both failed.',
      { cause: cleanupError },
    );
  }
  throw cause;
}
