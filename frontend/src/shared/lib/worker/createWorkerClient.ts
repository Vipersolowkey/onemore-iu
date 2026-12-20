type Reply = { id: number; ok: boolean; result?: unknown; error?: string }

/**
 * Promise-based RPC over a Web Worker. The worker is created lazily on first call.
 * The worker side answers every { id, ...payload } with { id, ok, result | error }.
 */
export function createWorkerClient<Req extends object>(create: () => Worker) {
  let worker: Worker | null = null
  let nextId = 1
  const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>()

  const get = () => {
    if (worker) return worker
    worker = create()
    worker.onmessage = (e: MessageEvent<Reply>) => {
      const p = pending.get(e.data.id)
      if (!p) return
      pending.delete(e.data.id)
      if (e.data.ok) p.resolve(e.data.result)
      else p.reject(new Error(e.data.error))
    }
    return worker
  }

  return function call<T>(payload: Req): Promise<T> {
    const id = nextId++
    return new Promise<T>((resolve, reject) => {
      pending.set(id, { resolve: resolve as (v: unknown) => void, reject })
      get().postMessage({ id, ...payload })
    })
  }
}

/** Worker side: answer each request with the handler's result. */
export function serveWorker<Req>(handler: (req: Req) => unknown) {
  self.onmessage = (e: MessageEvent<Req & { id: number }>) => {
    try {
      self.postMessage({ id: e.data.id, ok: true, result: handler(e.data) })
    } catch (err) {
      self.postMessage({ id: e.data.id, ok: false, error: (err as Error).message })
    }
  }
}
