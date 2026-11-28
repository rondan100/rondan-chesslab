export interface EngineEvalResult {
  bestMoveUci: string;
  scoreCp: number; // Always from side-to-move's perspective
  mate: number | null; // Positive = side-to-move mates in N, Negative = gets mated in |N|
  pvUci: string[];
  depth: number;
}

interface PendingQuery {
  resolve: (result: EngineEvalResult) => void;
  reject: (err: Error) => void;
  bestScoreCp: number;
  bestMate: number | null;
  bestPv: string[];
  bestDepth: number;
  timer: ReturnType<typeof setTimeout>;
}

/**
 * Browser Web Worker wrapper for Stockfish WASM / JS using the UCI protocol.
 * Zero backend engine setup required.
 */
export class StockfishClient {
  private worker: Worker | null = null;
  private readyPromise: Promise<void> | null = null;
  private isReady = false;
  private pending: PendingQuery | null = null;
  private engineLabel = "Stockfish 10 WASM";

  public getEngineName(): string {
    return this.engineLabel;
  }

  public async init(): Promise<void> {
    if (this.isReady && this.worker) return;
    if (this.readyPromise) return this.readyPromise;

    this.readyPromise = new Promise<void>((resolve, reject) => {
      if (typeof window === "undefined" || typeof Worker === "undefined") {
        reject(new Error("Web Workers não estão disponíveis neste ambiente."));
        return;
      }

      const supportsWasm =
        typeof WebAssembly === "object" &&
        typeof WebAssembly.validate === "function" &&
        WebAssembly.validate(Uint8Array.of(0x0, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00));

      const workerScript = supportsWasm
        ? "/stockfish/stockfish.wasm.js"
        : "/stockfish/stockfish.js";
      this.engineLabel = supportsWasm ? "Stockfish WASM (Worker)" : "Stockfish JS (Worker)";

      const bootWorker = (scriptPath: string, allowFallback: boolean) => {
        try {
          const worker = new Worker(scriptPath);
          this.worker = worker;

          let uciOk = false;
          const bootTimeout = setTimeout(() => {
            if (!this.isReady) {
              worker.terminate();
              if (allowFallback) {
                this.engineLabel = "Stockfish JS (Worker)";
                bootWorker("/stockfish/stockfish.js", false);
              } else {
                this.readyPromise = null;
                reject(new Error("Tempo esgotado ao inicializar o motor Stockfish."));
              }
            }
          }, 15000);

          worker.onerror = (event) => {
            clearTimeout(bootTimeout);
            worker.terminate();
            if (allowFallback) {
              this.engineLabel = "Stockfish JS (Worker)";
              bootWorker("/stockfish/stockfish.js", false);
            } else {
              this.readyPromise = null;
              reject(
                new Error(
                  `Falha ao carregar Stockfish Worker: ${event.message || "erro desconhecido"}`
                )
              );
            }
          };

          worker.onmessage = (event: MessageEvent<string>) => {
            const line = typeof event.data === "string" ? event.data.trim() : "";
            if (!line) return;

            if (!this.isReady) {
              if (line === "uciok") {
                uciOk = true;
                worker.postMessage("setoption name Hash value 16");
                worker.postMessage("isready");
              } else if (line === "readyok" && uciOk) {
                clearTimeout(bootTimeout);
                this.isReady = true;
                resolve();
              }
              return;
            }

            this.handleEngineLine(line);
          };

          worker.postMessage("uci");
        } catch (err) {
          if (allowFallback) {
            this.engineLabel = "Stockfish JS (Worker)";
            bootWorker("/stockfish/stockfish.js", false);
          } else {
            this.readyPromise = null;
            reject(err instanceof Error ? err : new Error(String(err)));
          }
        }
      };

      bootWorker(workerScript, supportsWasm);
    });

    return this.readyPromise;
  }

  private handleEngineLine(line: string): void {
    const current = this.pending;
    if (!current) return;

    if (line.startsWith("info ") && line.includes(" score ")) {
      // Ignore upperbound/lowerbound aspiration lines if we already have an exact score at same depth
      const depthMatch = line.match(/\bdepth\s+(\d+)/);
      const parsedDepth = depthMatch ? Number.parseInt(depthMatch[1], 10) : 0;

      const cpMatch = line.match(/\bscore\s+cp\s+(-?\d+)/);
      const mateMatch = line.match(/\bscore\s+mate\s+(-?\d+)/);
      const pvMatch = line.match(/\bpv\s+(.+)$/);

      if (parsedDepth >= current.bestDepth && (cpMatch || mateMatch)) {
        current.bestDepth = parsedDepth;
        if (mateMatch) {
          const mateVal = Number.parseInt(mateMatch[1], 10);
          current.bestMate = mateVal;
          current.bestScoreCp = mateVal > 0 ? 10000 - mateVal * 10 : -10000 - mateVal * 10;
        } else if (cpMatch) {
          current.bestMate = null;
          current.bestScoreCp = Number.parseInt(cpMatch[1], 10);
        }

        if (pvMatch) {
          current.bestPv = pvMatch[1]
            .trim()
            .split(/\s+/)
            .filter((tok) => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(tok));
        }
      }
      return;
    }

    if (line.startsWith("bestmove ")) {
      const parts = line.split(/\s+/);
      const bestMoveUci = parts[1] && parts[1] !== "(none)" ? parts[1] : "";
      clearTimeout(current.timer);
      this.pending = null;

      const pv =
        current.bestPv.length > 0
          ? current.bestPv
          : bestMoveUci
          ? [bestMoveUci]
          : [];

      current.resolve({
        bestMoveUci: bestMoveUci || pv[0] || "",
        scoreCp: current.bestScoreCp,
        mate: current.bestMate,
        pvUci: pv,
        depth: current.bestDepth,
      });
    }
  }

  public async evaluatePosition(
    fen: string,
    depth = 11,
    signal?: AbortSignal
  ): Promise<EngineEvalResult> {
    await this.init();
    if (!this.worker) {
      throw new Error("Motor Stockfish não inicializado.");
    }
    if (signal?.aborted) {
      throw new DOMException("Análise cancelada", "AbortError");
    }

    // Cancel any leftover pending request
    if (this.pending) {
      clearTimeout(this.pending.timer);
      this.pending.reject(new DOMException("Substituído por nova consulta", "AbortError"));
      this.pending = null;
      this.worker.postMessage("stop");
    }

    return new Promise<EngineEvalResult>((resolve, reject) => {
      const onAbort = () => {
        if (this.pending) {
          clearTimeout(this.pending.timer);
          this.pending = null;
          this.worker?.postMessage("stop");
          reject(new DOMException("Análise cancelada", "AbortError"));
        }
      };

      if (signal) {
        signal.addEventListener("abort", onAbort, { once: true });
      }

      const timer = setTimeout(() => {
        if (this.pending) {
          const fallback = this.pending;
          this.pending = null;
          this.worker?.postMessage("stop");
          signal?.removeEventListener("abort", onAbort);
          resolve({
            bestMoveUci: fallback.bestPv[0] || "",
            scoreCp: fallback.bestScoreCp,
            mate: fallback.bestMate,
            pvUci: fallback.bestPv,
            depth: fallback.bestDepth,
          });
        }
      }, 15000);

      this.pending = {
        resolve: (res) => {
          signal?.removeEventListener("abort", onAbort);
          resolve(res);
        },
        reject: (err) => {
          signal?.removeEventListener("abort", onAbort);
          reject(err);
        },
        bestScoreCp: 0,
        bestMate: null,
        bestPv: [],
        bestDepth: 0,
        timer,
      };

      this.worker!.postMessage(`position fen ${fen}`);
      this.worker!.postMessage(`go depth ${depth}`);
    });
  }

  public newGame(): void {
    if (this.worker && this.isReady) {
      this.worker.postMessage("ucinewgame");
    }
  }

  public terminate(): void {
    if (this.pending) {
      clearTimeout(this.pending.timer);
      this.pending.reject(new DOMException("Engine encerrado", "AbortError"));
      this.pending = null;
    }
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.isReady = false;
    this.readyPromise = null;
  }
}

let sharedClient: StockfishClient | null = null;

export function getSharedStockfishClient(): StockfishClient {
  if (!sharedClient) {
    sharedClient = new StockfishClient();
  }
  return sharedClient;
}
