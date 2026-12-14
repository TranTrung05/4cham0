/**
 * Con trỏ có đang ở trên tay nắm của gizmo (TransformControls) không.
 * Không raycast vào helper: trong đó có một mặt phẳng vô hình 100.000 × 100.000 dùng để
 * tính kéo, tia nào cũng trúng nên mọi cú nhấn đều bị coi là nhấn gizmo. `axis` do chính
 * TransformControls cập nhật khi rê/nhấn, và chỉ khác null khi trúng tay nắm thật.
 */
export interface GizmoState {
  axis: string | null;
  getHelper(): { visible: boolean };
}

export function isGizmoHandleActive(gizmo: GizmoState): boolean {
  return gizmo.getHelper().visible && gizmo.axis !== null;
}
