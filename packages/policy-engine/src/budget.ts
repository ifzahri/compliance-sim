/** Caps the work one evaluation may do, because rules can come from the policy editor. */
export class Budget {
  private steps = 0;
  private depth = 0;

  constructor(
    private readonly maxSteps = 100_000,
    private readonly maxDepth = 60,
  ) {}

  step(): void {
    if (++this.steps > this.maxSteps)
      throw new Error('The policy rule is too expensive to evaluate');
  }

  nested<T>(work: () => T): T {
    this.step();
    if (++this.depth > this.maxDepth) throw new Error('The policy rule is nested too deeply');
    try {
      return work();
    } finally {
      this.depth -= 1;
    }
  }
}
