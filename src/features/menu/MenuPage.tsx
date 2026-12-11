import { useId, useState } from 'react';
import {
  PageContainer,
  SearchBar,
  Toggle,
  FilterChip,
  EmptyState,
} from '../../components';
import BottomSheet from '../../components/ui/BottomSheet';
import { useMenuStore } from '../../stores/menuStore';
import { useStoreStore } from '../../stores/storeStore';
import { MENU_CATEGORIES } from '../../constants';
import { formatCurrency } from '../../utils';
import { notify } from '../../stores/notificationStore';
import { MenuIcon, PlusIcon } from '../../utils/icons';

export default function MenuPage() {
  const products = useMenuStore((s) => s.products);
  const toggleAvailable = useMenuStore((s) => s.toggleAvailable);
  const toggleActive = useMenuStore((s) => s.toggleActive);
  const addProduct = useMenuStore((s) => s.addProduct);
  const store = useStoreStore((s) => s.store);

  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('Semua');

  const [addOpen, setAddOpen] = useState(false);
  const [addName, setAddName] = useState('');
  const [addCategory, setAddCategory] = useState('Lontong');
  const [addPrice, setAddPrice] = useState('');
  const [addError, setAddError] = useState('');
  // Which field the error belongs to, so only that field is marked and focused.
  const [addErrorField, setAddErrorField] = useState<'name' | 'price' | null>(null);
  const uid = useId();

  const filtered = products.filter((p) => {
    const matchesSearch =
      search === '' || p.name.toLowerCase().includes(search.toLowerCase());
    const matchesCategory =
      activeCategory === 'Semua' || p.category === activeCategory;
    return matchesSearch && matchesCategory;
  });

  const handleAdd = () => {
    const price = Number(addPrice.replace(/[^0-9]/g, ''));
    if (!addName.trim()) {
      setAddError('Nama menu wajib diisi');
      setAddErrorField('name');
      document.getElementById(`${uid}-name`)?.focus();
      notify.warning('Nama menu wajib diisi', 'Data Tidak Lengkap');
      return;
    }
    if (!price || price <= 0) {
      setAddError('Harga harus lebih dari 0');
      setAddErrorField('price');
      document.getElementById(`${uid}-price`)?.focus();
      notify.warning('Harga harus lebih dari 0', 'Data Tidak Lengkap');
      return;
    }
    addProduct({
      storeId: store.id,
      name: addName.trim(),
      category: addCategory,
      price,
      addonIds: [],
    });
    notify.success(`Menu "${addName.trim()}" berhasil ditambahkan ke daftar!`, 'Menu Baru');
    setAddOpen(false);
    setAddName('');
    setAddPrice('');
    setAddError('');
    setAddErrorField(null);
  };

  return (
    <PageContainer>
      <div className="screen--fab flex flex-col gap-4">
        <h1 className="screen-title">Daftar Menu</h1>

        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Cari lontong, minuman, dll..."
          label="Cari menu"
        />

        <div className="chip-row" role="group" aria-label="Kategori">
          {MENU_CATEGORIES.map((category) => (
            <FilterChip
              key={category}
              active={activeCategory === category}
              label={category}
              onClick={() => setActiveCategory(category)}
            />
          ))}
        </div>

        <p className="text-sm text-ink-2" aria-live="polite">
          {filtered.length} item menu
        </p>

        {filtered.length > 0 ? (
          <ul className="list">
            {filtered.map((record) => (
              <li key={record.id} className="menu-row" data-active={record.active}>
                <div className="menu-row__info">
                  <span className="menu-row__name">{record.name}</span>
                  <span className="menu-row__meta">
                    <span className="num font-medium text-ink">{formatCurrency(record.price)}</span>
                    <span>{record.category}</span>
                  </span>
                  {!record.active ? (
                    <span className="tag tag--void">Nonaktif</span>
                  ) : !record.available ? (
                    <span className="tag tag--unpaid">Habis</span>
                  ) : null}
                </div>
                <div className="menu-row__switches">
                  <div className="menu-row__switch">
                    <Toggle
                      checked={record.available}
                      disabled={!record.active}
                      onChange={() => {
                        const nextState = !record.available;
                        toggleAvailable(record.id);
                        notify.info(
                          `"${record.name}" ditandai ${nextState ? "Tersedia" : "Habis"}.`,
                          "Ketersediaan Menu",
                        );
                      }}
                      label={`Tersedia: ${record.name}`}
                    />
                    <span aria-hidden="true">{record.available ? 'Tersedia' : 'Habis'}</span>
                  </div>
                  <div className="menu-row__switch">
                    <Toggle
                      checked={record.active}
                      onChange={() => {
                        const nextState = !record.active;
                        toggleActive(record.id);
                        notify.info(
                          `"${record.name}" ${nextState ? "diaktifkan" : "dinonaktifkan"}.`,
                          "Status Menu",
                        );
                      }}
                      label={`Aktif: ${record.name}`}
                    />
                    <span aria-hidden="true">{record.active ? 'Aktif' : 'Off'}</span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={<MenuIcon size={28} />}
            title="Tidak ada item menu ditemukan"
            description="Coba ubah kata kunci pencarian atau tambah menu baru"
          />
        )}
      </div>

      <div className="fab-dock">
        <button
          type="button"
          className="btn btn--primary"
          aria-haspopup="dialog"
          onClick={() => {
            setAddError('');
            setAddErrorField(null);
            setAddOpen(true);
          }}
        >
          <PlusIcon size={20} aria-hidden="true" />
          Tambah menu
        </button>
      </div>

      <BottomSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Tambah Menu"
        testId="add-menu-sheet"
        footer={
          <button type="button" className="btn btn--primary btn--lg" onClick={handleAdd}>
            Simpan Menu
          </button>
        }
      >
        <div className="field">
          <label htmlFor={`${uid}-name`} className="field__label">
            Nama Menu
          </label>
          <input
            id={`${uid}-name`}
            type="text"
            className="input"
            value={addName}
            onChange={(e) => setAddName(e.target.value)}
            placeholder="Contoh: Lontong Sayur Gulai Cubadak"
            autoComplete="off"
            aria-invalid={addErrorField === 'name'}
            aria-describedby={addErrorField === 'name' ? `${uid}-err` : undefined}
          />
        </div>
        <div className="field">
          <label htmlFor={`${uid}-cat`} className="field__label">
            Kategori
          </label>
          <select
            id={`${uid}-cat`}
            className="input"
            value={addCategory}
            onChange={(e) => setAddCategory(e.target.value)}
          >
            {MENU_CATEGORIES.filter((c) => c !== 'Semua').map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${uid}-price`} className="field__label">
            Harga (Rp)
          </label>
          <input
            id={`${uid}-price`}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            className="input num"
            value={addPrice}
            onChange={(e) => setAddPrice(e.target.value.replace(/[^0-9]/g, ''))}
            placeholder="10000"
            autoComplete="off"
            aria-invalid={addErrorField === 'price'}
            aria-describedby={addErrorField === 'price' ? `${uid}-err` : undefined}
          />
        </div>
        <p id={`${uid}-err`} className="field__error" role={addError ? 'alert' : undefined}>
          {addError}
        </p>
      </BottomSheet>
    </PageContainer>
  );
}
