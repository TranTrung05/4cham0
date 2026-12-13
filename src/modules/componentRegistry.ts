/**
 * Component Registry (module 6/18) — tra cứu linh kiện toàn cục (thật, dữ liệu từ Model Library).
 * Dùng cho: chọn linh kiện theo id, kiểm tra tương thích, tìm theo tên/alias.
 */
import type { ComponentSpec, ModelId } from '../core/types';
import { ModelLibrary } from '../models/registry';

export class ComponentRegistry {
  private byId = new Map<string, ComponentSpec>();
  private library: ModelLibrary;

  constructor(library: ModelLibrary) {
    this.library = library;
    for (const spec of library.getAllComponentSpecs()) {
      if (this.byId.has(spec.id)) {
        throw new Error(`[ComponentRegistry] Trùng id linh kiện: ${spec.id}`);
      }
      this.byId.set(spec.id, spec);
    }
  }

  get(componentId: string): ComponentSpec | undefined {
    return this.byId.get(componentId);
  }

  require(componentId: string): ComponentSpec {
    const spec = this.byId.get(componentId);
    if (!spec) throw new Error(`[ComponentRegistry] Không có linh kiện: ${componentId}`);
    return spec;
  }

  listByModel(modelId: ModelId): ComponentSpec[] {
    return this.library.getDefinition(modelId).specs;
  }

  findByName(query: string): ComponentSpec[] {
    return this.library.findByName(query);
  }

  count(): number {
    return this.byId.size;
  }
}
