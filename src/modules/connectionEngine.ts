/**
 * Connection & Constraint Engine (module 7/18) — quy tắc tương thích giữa linh kiện (thật).
 * Hai linh kiện nối được nhau khi: (1) nằm trong compatibleWith của nhau (quy tắc 2 chiều),
 * và (2) có cặp connector cùng type trỏ tới nhau. Engine chỉ kiểm tra dữ liệu registry,
 * không tự sinh kết nối giả.
 */
import type { ComponentSpec, ConnectorSpec } from '../core/types';
import type { ComponentRegistry } from './componentRegistry';

export interface Connection {
  fromComponentId: string;
  toComponentId: string;
  fromConnector: ConnectorSpec;
  toConnector: ConnectorSpec;
  connectorType: string;
}

export class ConnectionEngine {
  constructor(private registry: ComponentRegistry) {}

  /** Hai linh kiện có nối được nhau không (theo quy tắc 2 chiều + cùng loại connector)? */
  canConnect(aId: string, bId: string): boolean {
    if (aId === bId) return false;
    const a = this.registry.get(aId);
    const b = this.registry.get(bId);
    if (!a || !b) return false;
    if (!a.compatibleWith.includes(bId) || !b.compatibleWith.includes(aId)) return false;
    return this.findConnection(a, b) !== null;
  }

  /** Tìm cặp connector nối hai linh kiện (null nếu không nối được). */
  findConnection(a: ComponentSpec, b: ComponentSpec): Connection | null {
    for (const ca of a.connectors) {
      if (!ca.compatibleWith.includes(b.id)) continue;
      for (const cb of b.connectors) {
        if (cb.type === ca.type && cb.compatibleWith.includes(a.id)) {
          return {
            fromComponentId: a.id,
            toComponentId: b.id,
            fromConnector: ca,
            toConnector: cb,
            connectorType: ca.type,
          };
        }
      }
    }
    return null;
  }

  /** Liệt kê mọi kết nối hợp lệ của một linh kiện. */
  listConnections(componentId: string): Connection[] {
    const spec = this.registry.get(componentId);
    if (!spec) return [];
    const out: Connection[] = [];
    for (const otherId of spec.compatibleWith) {
      const other = this.registry.get(otherId);
      if (!other) continue;
      const conn = this.findConnection(spec, other);
      if (conn) out.push(conn);
    }
    return out;
  }
}
