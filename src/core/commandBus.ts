/**
 * Command Bus — dispatcher lệnh theo hợp đồng kineverse-interaction/1.0
 * (giữ nguyên format từ KineverseBridge.cs để mọi nguồn điều khiển — chuột, camera,
 * găng, giọng nói — dùng chung một dispatcher, đúng như app.js / unity-bridge.js gốc).
 *
 * Phase 1 implement thật: SELECT, CANCEL, RESET, SWITCH_MODE.
 * GRAB / RELEASE / MOVE / SCALE: chuyển cho Assembly Engine ở Phase 3 — hiện tại ghi log
 * rõ ràng "chưa implement" thay vì giả vờ thực hiện.
 */
import type { InteractionCommand, InteractionMessage } from './types';

export type CommandHandler = (message: InteractionMessage) => void;

const IMPLEMENTED_IN_PHASE_1: InteractionCommand[] = ['SELECT', 'CANCEL', 'RESET', 'SWITCH_MODE'];
const DEFERRED_TO_PHASE_3: InteractionCommand[] = ['GRAB', 'RELEASE', 'MOVE', 'SCALE'];

export class CommandBus {
  private handlers = new Map<InteractionCommand, Set<CommandHandler>>();

  on(command: InteractionCommand, handler: CommandHandler): () => void {
    let set = this.handlers.get(command);
    if (!set) {
      set = new Set();
      this.handlers.set(command, set);
    }
    set.add(handler);
    return () => {
      set.delete(handler);
    };
  }

  dispatch(message: InteractionMessage): boolean {
    const handlers = this.handlers.get(message.command);
    if (DEFERRED_TO_PHASE_3.includes(message.command)) {
      console.info(
        `[CommandBus] ${message.command} chưa implement — thuộc Phase 3 (Assembly Engine). Message:`,
        message.message_id,
      );
    }
    if (!handlers || handlers.size === 0) {
      if (!IMPLEMENTED_IN_PHASE_1.includes(message.command)) {
        console.warn(`[CommandBus] Không có handler cho lệnh ${message.command}`);
      }
      return false;
    }
    handlers.forEach((handler) => handler(message));
    return true;
  }
}

/** Helper tạo message đúng hợp đồng kineverse-interaction/1.0. */
export function createMessage(
  command: InteractionCommand,
  source: InteractionMessage['source'],
  overrides: Partial<InteractionMessage['payload']> = {},
): InteractionMessage {
  return {
    type: 'interaction',
    message_id: `web_${Date.now()}`,
    source,
    command,
    timestamp: Date.now() / 1000,
    payload: {
      dx: 0,
      dy: 0,
      delta: 0,
      hand: 'right',
      gesture: '',
      position: { x: 0.5, y: 0.5, z: 0 },
      ...overrides,
    },
  };
}
