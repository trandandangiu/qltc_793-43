import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Check, Pencil, Plus, Save, X } from 'lucide-react';
import { api } from '../api/client';
import { formatVnd } from '../utils/format';

export function SettingsPage() {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ['settings'], queryFn: api.getSettings });

  const [propertyForm, setPropertyForm] = useState({
    buildingName: '',
    address: '',
    defaultElectricRate: 4000,
    bankCode: 'VCB',
    bankName: '',
    bankAccountNumber: '',
    bankAccountHolder: '',
    qrMode: 'DYNAMIC' as 'DYNAMIC' | 'CUSTOM_IMAGE',
    customQrImage: '',
  });

  const [newUnit, setNewUnit] = useState({
    code: '',
    name: '',
    defaultRent: 0,
    defaultWater: 0,
    defaultTrash: 0,
    defaultElevator: 0,
  });

  const [editingUnitId, setEditingUnitId] = useState<number | null>(null);
  const [unitEditDraft, setUnitEditDraft] = useState({ name: '', defaultRent: 0 });
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (data?.property) {
      setPropertyForm({
        buildingName: data.property.buildingName,
        address: data.property.address,
        defaultElectricRate: data.property.defaultElectricRate,
        bankCode: data.property.bankCode,
        bankName: data.property.bankName,
        bankAccountNumber: data.property.bankAccountNumber,
        bankAccountHolder: data.property.bankAccountHolder,
        qrMode: 'DYNAMIC',
        customQrImage: '',
      });
    }
  }, [data]);

  const savePropertyMutation = useMutation({
    mutationFn: api.updateProperty,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      queryClient.invalidateQueries({ queryKey: ['billing-detail'] });
      setToast('Đã lưu cấu hình tòa nhà & tài khoản VietQR!');
      setTimeout(() => setToast(''), 3000);
    },
  });

  const updateUnitMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: { name: string; defaultRent: number } }) =>
      api.updateUnit(id, payload),
    onSuccess: () => {
      setEditingUnitId(null);
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      setToast('Đã cập nhật thông tin tầng!');
      setTimeout(() => setToast(''), 3000);
    },
  });

  const createUnitMutation = useMutation({
    mutationFn: api.createUnit,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      setNewUnit({
        code: '',
        name: '',
        defaultRent: 0,
        defaultWater: 0,
        defaultTrash: 0,
        defaultElevator: 0,
      });
      setToast('Đã thêm tầng/phòng mới!');
      setTimeout(() => setToast(''), 3000);
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
          Cài đặt Tòa nhà & Tầng
        </h1>
        <p className="mt-1 text-base text-slate-600">
          Thông tin ngân hàng dùng để tự động tạo mã VietQR điền sẵn số tiền trên phiếu thu.
        </p>
      </div>

      {toast && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-base font-semibold text-emerald-800">
          {toast}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            savePropertyMutation.mutate(propertyForm);
          }}
          className="space-y-4 rounded-3xl border border-sky-100 bg-white/95 p-5 shadow-sm sm:p-6"
        >
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-sky-600" />
            <h2 className="text-lg font-bold text-slate-800">Thông tin Tòa nhà & Ngân hàng</h2>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-sm font-semibold text-slate-600">Tên tòa nhà</label>
              <input
                type="text"
                value={propertyForm.buildingName}
                onChange={(e) => setPropertyForm((p) => ({ ...p, buildingName: e.target.value }))}
                className="mt-1 min-h-12 w-full rounded-2xl border border-slate-200 px-3.5 text-base"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-semibold text-slate-600">
                Địa chỉ in trên phiếu
              </label>
              <input
                type="text"
                value={propertyForm.address}
                onChange={(e) => setPropertyForm((p) => ({ ...p, address: e.target.value }))}
                className="mt-1 min-h-12 w-full rounded-2xl border border-slate-200 px-3.5 text-base"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-600">
                Đơn giá điện (đ/kWh)
              </label>
              <input
                type="number"
                value={propertyForm.defaultElectricRate}
                onChange={(e) =>
                  setPropertyForm((p) => ({ ...p, defaultElectricRate: Number(e.target.value) }))
                }
                className="mt-1 min-h-12 w-full rounded-2xl border border-slate-200 px-3.5 text-base font-bold"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-600">
                Mã ngân hàng VietQR
              </label>
              <input
                type="text"
                value={propertyForm.bankCode}
                onChange={(e) => setPropertyForm((p) => ({ ...p, bankCode: e.target.value }))}
                className="mt-1 min-h-12 w-full rounded-2xl border border-slate-200 px-3.5 text-base"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-600">Tên ngân hàng</label>
              <input
                type="text"
                value={propertyForm.bankName}
                onChange={(e) => setPropertyForm((p) => ({ ...p, bankName: e.target.value }))}
                className="mt-1 min-h-12 w-full rounded-2xl border border-slate-200 px-3.5 text-base"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-600">Số tài khoản</label>
              <input
                type="text"
                value={propertyForm.bankAccountNumber}
                onChange={(e) =>
                  setPropertyForm((p) => ({ ...p, bankAccountNumber: e.target.value }))
                }
                className="mt-1 min-h-12 w-full rounded-2xl border border-slate-200 px-3.5 font-mono text-base font-bold"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-semibold text-slate-600">
                Tên chủ tài khoản
              </label>
              <input
                type="text"
                value={propertyForm.bankAccountHolder}
                onChange={(e) =>
                  setPropertyForm((p) => ({ ...p, bankAccountHolder: e.target.value }))
                }
                className="mt-1 min-h-12 w-full rounded-2xl border border-slate-200 px-3.5 text-base"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savePropertyMutation.isPending}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-600 to-blue-600 px-5 text-base font-bold text-white shadow-md shadow-sky-600/25 hover:from-sky-700 hover:to-blue-700 sm:w-auto"
          >
            <Save className="h-5 w-5" />
            Lưu cấu hình
          </button>
        </form>

        {/* Units list (only Name + Rent + Edit) */}
        <div className="space-y-4 rounded-3xl border border-sky-100 bg-white/95 p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-bold text-slate-800">
            Danh sách Tầng cho thuê ({data?.units.length ?? 0})
          </h2>

          <div className="divide-y divide-slate-100">
            {data?.units.map((u) => {
              const isEditing = editingUnitId === u.id;
              if (isEditing) {
                return (
                  <div key={u.id} className="flex flex-wrap items-center gap-2 py-3.5">
                    <input
                      type="text"
                      value={unitEditDraft.name}
                      onChange={(e) => setUnitEditDraft((p) => ({ ...p, name: e.target.value }))}
                      className="min-h-11 flex-1 rounded-xl border border-slate-200 px-3 text-base font-semibold"
                    />
                    <input
                      type="number"
                      value={unitEditDraft.defaultRent}
                      onChange={(e) =>
                        setUnitEditDraft((p) => ({ ...p, defaultRent: Number(e.target.value) }))
                      }
                      className="min-h-11 w-40 rounded-xl border border-slate-200 px-3 text-right text-base font-bold tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateUnitMutation.mutate({
                          id: u.id,
                          payload: {
                            name: unitEditDraft.name.trim(),
                            defaultRent: unitEditDraft.defaultRent,
                          },
                        })
                      }
                      className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white hover:bg-emerald-700"
                      title="Lưu"
                    >
                      <Check className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingUnitId(null)}
                      className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200"
                      title="Hủy"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                );
              }

              return (
                <div key={u.id} className="flex items-center justify-between py-3.5 text-base">
                  <p className="font-bold text-slate-900">{u.name}</p>
                  <div className="flex items-center gap-3">
                    <p className="text-lg font-extrabold text-sky-700 tabular-nums">
                      {formatVnd(u.defaultRent)}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingUnitId(u.id);
                        setUnitEditDraft({ name: u.name, defaultRent: u.defaultRent });
                      }}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-700 hover:bg-sky-100"
                      title="Sửa tên & giá thuê"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newUnit.code.trim() || !newUnit.name.trim()) return;
              createUnitMutation.mutate({
                code: newUnit.code.trim().toUpperCase(),
                name: newUnit.name.trim(),
                sortOrder: (data?.units.length ?? 0) + 1,
                tenantName: '',
                defaultRent: Number(newUnit.defaultRent),
                defaultWater: Number(newUnit.defaultWater),
                defaultTrash: Number(newUnit.defaultTrash),
                defaultElevator: Number(newUnit.defaultElevator),
                defaultOther: 0,
                isActive: true,
              });
            }}
            className="border-t border-slate-100 pt-4"
          >
            <p className="mb-2.5 text-sm font-bold text-slate-600">Thêm tầng / phòng mới</p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                placeholder="Mã (VD: TANG_4)"
                value={newUnit.code}
                onChange={(e) => setNewUnit((p) => ({ ...p, code: e.target.value }))}
                className="min-h-12 rounded-2xl border border-slate-200 px-3.5 text-base"
              />
              <input
                type="text"
                placeholder="Tên (VD: Tầng 4)"
                value={newUnit.name}
                onChange={(e) => setNewUnit((p) => ({ ...p, name: e.target.value }))}
                className="min-h-12 rounded-2xl border border-slate-200 px-3.5 text-base"
              />
              <input
                type="number"
                placeholder="Giá thuê mặc định"
                value={newUnit.defaultRent || ''}
                onChange={(e) => setNewUnit((p) => ({ ...p, defaultRent: Number(e.target.value) }))}
                className="min-h-12 rounded-2xl border border-slate-200 px-3.5 text-base sm:col-span-2"
              />
            </div>
            <button
              type="submit"
              className="mt-3 inline-flex min-h-12 w-full items-center justify-center gap-1.5 rounded-2xl bg-slate-900 px-5 text-base font-bold text-white hover:bg-slate-800 sm:w-auto"
            >
              <Plus className="h-5 w-5" />
              Thêm tầng
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
