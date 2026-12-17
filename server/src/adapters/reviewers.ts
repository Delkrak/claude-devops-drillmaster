import { readFileSync } from 'node:fs'
import { ReviewerFailure, type Reviewer, type ReviewRequest, type ReviewResult } from '../ports.js'

export class ScriptedReviewer implements Reviewer {
  readonly requests: ReviewRequest[] = []
  private readonly answersByKind: Map<string, unknown[]>

  constructor(answersByKind: Record<string, unknown[]>) {
    this.answersByKind = new Map(Object.entries(answersByKind).map(([kind, answers]) => [kind, [...answers]]))
  }

  enqueue(kind: string, ...answers: unknown[]) {
    this.answersByKind.set(kind, [...(this.answersByKind.get(kind) ?? []), ...answers])
  }

  static fromFile(scriptFile: string) {
    return new ScriptedReviewer(JSON.parse(readFileSync(scriptFile, 'utf8')) as Record<string, unknown[]>)
  }

  async review(request: ReviewRequest): Promise<ReviewResult> {
    this.requests.push(request)
    const answers = this.answersByKind.get(request.kind)
    if (!answers || answers.length === 0) {
      throw new ReviewerFailure(`The scripted reviewer has no answer left for "${request.kind}".`, [], 0)
    }
    // A scripted answer costs no tokens.
    return { answer: answers.shift(), usage: [] }
  }
}

export class UnavailableReviewer implements Reviewer {
  async review(request: ReviewRequest): Promise<never> {
    throw new ReviewerFailure(`No reviewer is configured to judge "${request.kind}".`, [], 0)
  }
}
