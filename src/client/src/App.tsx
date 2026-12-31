import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import { Globe } from "./Globe";
import { CITY_SUGGESTIONS, TIMEZONE_OPTIONS, type CitySuggestion } from "./cities";
import { mapsSearchUrl } from "./mapHelpers.mjs";

const FIELDS = actionFields<typeof Actions>();

type Place = ApiResponse<typeof api, "listPlaces">["places"][number];

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

function formatKm(km: number): string {
  return `${Math.round(km).toLocaleString("zh-TW")} km`;
}

function localClock(now: Date, timezone: string): { time: string; date: string; phase: string } {
  try {
    const time = new Intl.DateTimeFormat("zh-TW", {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(now);
    const date = new Intl.DateTimeFormat("zh-TW", {
      timeZone: timezone,
      month: "numeric",
      day: "numeric",
      weekday: "short",
    }).format(now);
    const hour = Number(
      new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hour: "2-digit", hour12: false }).format(now),
    );
    const phase = hour >= 5 && hour < 7 ? "清晨" : hour >= 7 && hour < 17 ? "白天" : hour >= 17 && hour < 19 ? "黃昏" : "夜晚";
    return { time, date, phase };
  } catch {
    return { time: "--:--:--", date: "", phase: "" };
  }
}

interface FormState {
  name: string;
  region: string;
  lat: string;
  lng: string;
  timezone: string;
  note: string;
  visitedAt: string;
}

const EMPTY_FORM: FormState = {
  name: "",
  region: "",
  lat: "",
  lng: "",
  timezone: "Asia/Shanghai",
  note: "",
  visitedAt: "",
};

export function App() {
  const queryClient = useQueryClient();
  const placesQuery = useQuery({
    queryKey: ["places"],
    queryFn: () => api.listPlaces({}),
  });
  const places = useMemo(() => placesQuery.data?.places ?? [], [placesQuery.data]);
  const hub = places[0];

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [focus, setFocus] = useState<{ id: number; nonce: number } | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formError, setFormError] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const globeTopRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["places"] });

  const savePlace = useMutation({
    mutationFn: async (payload: {
      name: string;
      region: string;
      lat: number;
      lng: number;
      timezone: string;
      note: string;
      visitedAt: string | null;
    }) =>
      editingId != null
        ? await api.updatePlace({ id: editingId, ...payload })
        : await api.addPlace(payload),
    onSuccess: (_data, payload) => {
      setNotice(editingId != null ? `已更新「${payload.name}」` : `已點亮「${payload.name}」`);
      setForm(EMPTY_FORM);
      setEditingId(null);
      setFormError("");
    },
    onError: (error) => setFormError(error instanceof Error ? error.message : "保存失敗，請再試一次"),
    onSettled: invalidate,
  });

  const deletePlace = useMutation({
    mutationFn: (id: number) => api.deletePlace({ id }),
    onSuccess: () => {
      setConfirmDeleteId(null);
      setNotice("已移除該足跡");
    },
    onError: (error) => setNotice(error instanceof Error ? error.message : "刪除失敗，請再試一次"),
    onSettled: invalidate,
  });

  const stats = useMemo(() => {
    if (!hub) return null;
    const legs = places.slice(1).map((p) => ({ place: p, km: haversineKm(hub, p) }));
    const totalKm = legs.reduce((sum, l) => sum + l.km, 0);
    const farthest = legs.reduce<{ place: Place; km: number } | null>(
      (best, l) => (!best || l.km > best.km ? l : best),
      null,
    );
    const countries = new Set(
      places.map((p) => (p.region.split("·")[0] ?? p.region).trim()).filter(Boolean),
    );
    return { totalKm, farthest, countryCount: countries.size, legs };
  }, [hub, places]);

  const legKm = useMemo(() => {
    const map = new Map<number, number>();
    for (const leg of stats?.legs ?? []) map.set(leg.place.id, leg.km);
    return map;
  }, [stats]);

  const viewPlace = (id: number) => {
    setSelectedId(id);
    setFocus({ id, nonce: Date.now() });
    globeTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const pickCity = (city: CitySuggestion) => {
    setEditingId(null);
    setFormError("");
    setForm({
      name: city.name,
      region: city.region,
      lat: String(city.lat),
      lng: String(city.lng),
      timezone: city.timezone,
      note: "",
      visitedAt: "",
    });
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const startEdit = (place: Place) => {
    setEditingId(place.id);
    setFormError("");
    setForm({
      name: place.name,
      region: place.region,
      lat: String(place.lat),
      lng: String(place.lng),
      timezone: place.timezone,
      note: place.note,
      visitedAt: place.visitedAt ?? "",
    });
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const submitForm = (e: FormEvent) => {
    e.preventDefault();
    const lat = Number(form.lat);
    const lng = Number(form.lng);
    if (!form.name.trim()) {
      setFormError("請填地點名稱");
      return;
    }
    if (form.lat.trim() === "" || !Number.isFinite(lat) || lat < -90 || lat > 90) {
      setFormError("緯度請填 -90 到 90 之間的數字（南緯為負），或從上方常用城市選一個自動填入");
      return;
    }
    if (form.lng.trim() === "" || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      setFormError("經度請填 -180 到 180 之間的數字（西經為負），或從上方常用城市選一個自動填入");
      return;
    }
    setFormError("");
    savePlace.mutate({
      name: form.name.trim(),
      region: form.region.trim(),
      lat,
      lng,
      timezone: form.timezone,
      note: form.note.trim(),
      visitedAt: form.visitedAt || null,
    });
  };

  const suggestions = CITY_SUGGESTIONS.filter(
    (c) => !places.some((p) => p.name.includes(c.name)),
  );

  const inputCls =
    "w-full rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-base text-[var(--text)] outline-none focus:border-[var(--accent)]";
  const labelCls = "mb-1 block text-sm font-medium text-[var(--dim)]";

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-3xl px-3 pb-10 sm:px-4">
        <div ref={globeTopRef} className="scroll-mt-2 pt-2">
          <div className="relative overflow-hidden rounded-3xl shadow-[0_18px_50px_rgba(3,10,30,0.45)] ring-1 ring-[#1d2f4d]">
            <Globe
              places={places}
              selectedId={selectedId}
              onSelect={(id) => {
                setSelectedId(id);
                setFocus({ id, nonce: Date.now() });
              }}
              focus={focus}
            />
            <div className="pointer-events-none absolute left-3 top-3 rounded-full border border-[rgba(245,181,68,0.45)] bg-[rgba(6,16,36,0.72)] px-3 py-1.5 text-xs font-medium text-[#ffe9bd] backdrop-blur">
              已點亮 {places.length} 處
              {hub ? ` · 起點 ${hub.name}` : ""}
            </div>
          </div>
          <p className="mt-1.5 text-right text-[11px] text-[var(--dim)]">
            <a
              href="https://www.facebook.com/maps/attribution_terms"
              target="_blank"
              rel="noopener"
              className="underline-offset-2 hover:underline"
            >
              © OpenStreetMap contributors, Map Data Legal Notices
            </a>
          </p>
        </div>

        {placesQuery.isPending && <p className="py-8 text-center text-[var(--dim)]">正在點亮足跡…</p>}
        {placesQuery.error && (
          <p className="py-8 text-center text-[var(--danger)]">
            足跡載入失敗，請下拉刷新或稍後再開。
          </p>
        )}

        {stats && hub && (
          <section aria-label="足跡統計" className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[
              { label: "已點亮地點", value: `${places.length} 處` },
              { label: "國家 / 地區", value: `${stats.countryCount} 個` },
              { label: `自${hub.name.split("·")[0]?.trim() ?? "起點"}航線總里程`, value: formatKm(stats.totalKm) },
              {
                label: "最遠一站",
                value: stats.farthest
                  ? `${stats.farthest.place.name.split("·").pop()?.trim() ?? ""} ${formatKm(stats.farthest.km)}`
                  : "—",
              },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-2xl bg-[var(--surface)] px-3.5 py-3 ring-1 ring-[var(--border)]"
              >
                <p className="text-xs text-[var(--dim)]">{s.label}</p>
                <p className="font-display tnum mt-1 text-lg font-bold leading-snug">{s.value}</p>
              </div>
            ))}
          </section>
        )}

        {notice && (
          <p role="status" className="mt-3 rounded-xl bg-[var(--surface-alt)] px-3.5 py-2.5 text-sm ring-1 ring-[var(--border)]">
            {notice}
          </p>
        )}

        <section aria-label="足跡列表" className="mt-5 space-y-3">
          {places.map((place, idx) => {
            const clock = localClock(now, place.timezone);
            const km = legKm.get(place.id);
            const mapUrl = mapsSearchUrl({
              label: place.name,
              locality: place.region,
              lat: place.lat,
              lng: place.lng,
            });
            const isSelected = place.id === selectedId;
            return (
              <article
                key={place.id}
                className={`flex overflow-hidden rounded-2xl bg-[var(--surface)] ring-1 ${
                  isSelected ? "ring-2 ring-[var(--amber)]" : "ring-[var(--border)]"
                }`}
              >
                <div className="min-w-0 flex-1 px-4 py-3.5">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <h2 className="font-display text-xl font-bold">{place.name}</h2>
                    {idx === 0 && (
                      <span className="rounded-full bg-[var(--amber)] px-2 py-0.5 text-[11px] font-bold text-[#1a1206]">
                        起點
                      </span>
                    )}
                    <span className="text-sm text-[var(--dim)]">{place.region}</span>
                  </div>
                  {place.note && <p className="mt-1.5 text-sm leading-relaxed">{place.note}</p>}
                  <p className="tnum mt-1.5 text-xs text-[var(--dim)]">
                    {Math.abs(place.lat).toFixed(2)}°{place.lat >= 0 ? "N" : "S"} ·{" "}
                    {Math.abs(place.lng).toFixed(2)}°{place.lng >= 0 ? "E" : "W"}
                    {place.visitedAt ? ` · 到訪 ${place.visitedAt}` : ""}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      aria-label={`在地球上查看${place.name}`}
                      onClick={() => viewPlace(place.id)}
                      className="rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-sm font-semibold text-[var(--on-accent)]"
                    >
                      在地球上查看
                    </button>
                    {mapUrl && (
                      <a
                        href={mapUrl}
                        target="_blank"
                        rel="noopener"
                        aria-label={`在地圖中打開${place.name}`}
                        className="inline-flex items-center rounded-full px-3 py-1.5 text-sm font-medium text-[var(--ice)] ring-1 ring-[var(--border)]"
                      >
                        在地圖中打開
                      </a>
                    )}
                    <button
                      type="button"
                      aria-label={`編輯${place.name}`}
                      onClick={() => startEdit(place)}
                      className="rounded-full px-3 py-1.5 text-sm font-medium ring-1 ring-[var(--border)]"
                    >
                      編輯
                    </button>
                    {confirmDeleteId === place.id ? (
                      <>
                        <button
                          type="button"
                          aria-label={`確認刪除${place.name}`}
                          disabled={deletePlace.isPending}
                          onClick={() => deletePlace.mutate(place.id)}
                          className="rounded-full bg-[var(--danger)] px-3 py-1.5 text-sm font-semibold text-white"
                        >
                          確認刪除
                        </button>
                        <button
                          type="button"
                          aria-label="取消刪除"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-full px-3 py-1.5 text-sm font-medium ring-1 ring-[var(--border)]"
                        >
                          取消
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        aria-label={`刪除${place.name}`}
                        onClick={() => setConfirmDeleteId(place.id)}
                        className="rounded-full px-3 py-1.5 text-sm font-medium text-[var(--danger)] ring-1 ring-[var(--border)]"
                      >
                        刪除
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex w-[104px] shrink-0 flex-col items-center justify-center gap-0.5 border-l border-dashed border-[var(--border)] bg-[var(--surface-alt)] px-2 py-3 text-center sm:w-[128px]">
                  <p className="text-[11px] tracking-widest text-[var(--dim)]">
                    BP-{String(idx + 1).padStart(2, "0")}
                  </p>
                  <p className="tnum text-base font-bold leading-tight">{clock.time}</p>
                  <p className="text-xs text-[var(--dim)]">
                    {clock.date} · {clock.phase}
                  </p>
                  <p className="tnum mt-1 text-xs font-semibold text-[var(--accent)]">
                    {idx === 0 ? "航線起點" : km != null ? `距起點 ${formatKm(km)}` : ""}
                  </p>
                </div>
              </article>
            );
          })}
          {!placesQuery.isPending && places.length === 0 && (
            <p className="rounded-2xl bg-[var(--surface)] px-4 py-6 text-center text-[var(--dim)] ring-1 ring-[var(--border)]">
              還沒有點亮任何地方。從下方常用城市選一個，或手動填入去過的地方。
            </p>
          )}
        </section>

        <section aria-label="點亮新地方" className="mt-7">
          <h2 className="font-display text-xl font-bold">點亮新地方</h2>
          <p className="mt-1 text-sm text-[var(--dim)]">
            點一個常用城市自動填好座標，確認後點亮；也可以在下方手動填任何地方。
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {suggestions.map((city) => (
              <button
                key={city.name}
                type="button"
                aria-label={`選擇${city.name}填入表單`}
                onClick={() => pickCity(city)}
                className="rounded-full bg-[var(--surface)] px-3.5 py-1.5 text-sm font-medium ring-1 ring-[var(--border)] active:ring-[var(--amber)]"
              >
                {city.name}
              </button>
            ))}
          </div>

          <div ref={formRef} className="mt-4 scroll-mt-4 rounded-2xl bg-[var(--surface)] p-4 ring-1 ring-[var(--border)]">
            <h3 className="font-display text-lg font-bold">
              {editingId != null ? "編輯足跡" : "手動添加"}
            </h3>
            <form onSubmit={submitForm} className="mt-3 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="place-name" className={labelCls}>地點名稱</label>
                  <input
                    id="place-name"
                    {...FIELDS.addPlace.name}
                    className={inputCls}
                    placeholder="如：成都 · 339"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="place-region" className={labelCls}>國家 / 地區</label>
                  <input
                    id="place-region"
                    {...FIELDS.addPlace.region}
                    className={inputCls}
                    placeholder="如：中國 · 四川"
                    value={form.region}
                    onChange={(e) => setForm({ ...form, region: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="place-lat" className={labelCls}>緯度（南緯為負）</label>
                  <input
                    id="place-lat"
                    {...FIELDS.addPlace.lat}
                    type="number"
                    step="any"
                    inputMode="decimal"
                    className={inputCls}
                    placeholder="如：30.67"
                    value={form.lat}
                    onChange={(e) => setForm({ ...form, lat: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="place-lng" className={labelCls}>經度（西經為負）</label>
                  <input
                    id="place-lng"
                    {...FIELDS.addPlace.lng}
                    type="number"
                    step="any"
                    inputMode="decimal"
                    className={inputCls}
                    placeholder="如：104.07"
                    value={form.lng}
                    onChange={(e) => setForm({ ...form, lng: e.target.value })}
                  />
                </div>
                <div>
                  <label htmlFor="place-tz" className={labelCls}>當地時區</label>
                  <select
                    id="place-tz"
                    className={inputCls}
                    value={form.timezone}
                    onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                  >
                    {!TIMEZONE_OPTIONS.some((o) => o.value === form.timezone) && (
                      <option value={form.timezone}>{form.timezone}</option>
                    )}
                    {TIMEZONE_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="place-date" className={labelCls}>到訪日期（可不填）</label>
                  <input
                    id="place-date"
                    type="date"
                    className={inputCls}
                    value={form.visitedAt}
                    onChange={(e) => setForm({ ...form, visitedAt: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label htmlFor="place-note" className={labelCls}>備註（可不填）</label>
                <input
                  id="place-note"
                  {...FIELDS.addPlace.note}
                  className={inputCls}
                  placeholder="如：騎摩托路過，夜景很美"
                  value={form.note}
                  onChange={(e) => setForm({ ...form, note: e.target.value })}
                />
              </div>
              {formError && (
                <p role="alert" className="text-sm font-medium text-[var(--danger)]">
                  {formError}
                </p>
              )}
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={savePlace.isPending}
                  className="rounded-full bg-[var(--accent)] px-5 py-2 text-base font-bold text-[var(--on-accent)] disabled:opacity-60"
                >
                  {savePlace.isPending ? "保存中…" : editingId != null ? "保存修改" : "點亮此地"}
                </button>
                {editingId != null && (
                  <button
                    type="button"
                    aria-label="取消編輯"
                    onClick={() => {
                      setEditingId(null);
                      setForm(EMPTY_FORM);
                      setFormError("");
                    }}
                    className="rounded-full px-4 py-2 text-base font-medium ring-1 ring-[var(--border)]"
                  >
                    取消
                  </button>
                )}
              </div>
            </form>
          </div>
        </section>
      </main>
    </div>
  );
}
