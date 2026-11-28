import React, { useEffect, useState } from 'react';
import {
  User,
  Server,
  Code2,
  Copy,
  Check,
  Trash2,
  Pencil,
  X,
  RotateCcw,
  Palette,
  CheckCircle2,
  Sun,
  Moon,
  LogOut,
  DollarSign,
} from 'lucide-react';
import { Card, Button, Badge, Input } from '../../../components/ui';
import { expensesService } from '../../../services/expensesService';
import { incomeService } from '../../../services/incomeService';
import { usePreferencesStore } from '../../../stores/preferencesStore';
import { useAuthStore } from '../../../stores/authStore';
import { useNavigate } from 'react-router-dom';
import {
  ACCENT_PRESETS,
  ICON_OPTIONS,
  findPreset,
  findIcon,
} from '../../../lib/preferences';
import { DEFAULT_COP_PER_USD } from '../../../config/app';
import { formatAmountInput, parseAmountInput } from '../../../utils/format';

export const Settings: React.FC = () => {
  const [copied, setCopied] = useState(false);
  const [pingResult, setPingResult] = useState<string | null>(null);
  const [pinging, setPinging] = useState(false);
  const [counts, setCounts] = useState({ expenses: 0, income: 0 });
  const [loadingCounts, setLoadingCounts] = useState(true);

  const displayName = usePreferencesStore((s) => s.displayName);
  const iconName = usePreferencesStore((s) => s.iconName);
  const accentKey = usePreferencesStore((s) => s.accentKey);
  const darkMode = usePreferencesStore((s) => s.darkMode);
  const setDisplayName = usePreferencesStore((s) => s.setDisplayName);
  const setIconName = usePreferencesStore((s) => s.setIconName);
  const setAccentKey = usePreferencesStore((s) => s.setAccentKey);
  const setDarkMode = usePreferencesStore((s) => s.setDarkMode);
  const resetPrefs = usePreferencesStore((s) => s.reset);

  const currency = usePreferencesStore((s) => s.currency);
  const copPerUsd =
    usePreferencesStore((s) => s.copPerUsd) ?? DEFAULT_COP_PER_USD;
  const setCurrency = usePreferencesStore((s) => s.setCurrency);
  const setCopPerUsd = usePreferencesStore((s) => s.setCopPerUsd);
  // null while the rate input isn't being edited
  const [rateDraft, setRateDraft] = useState<string | null>(null);

  const authUser = useAuthStore((s) => s.user);
  const authLogout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(displayName);
  const [savedFlash, setSavedFlash] = useState(false);

  const preset = findPreset(accentKey);
  const Icon = findIcon(iconName).component;

  const refreshCounts = React.useCallback(async () => {
    setLoadingCounts(true);
    try {
      const [e, i] = await Promise.all([
        expensesService.getAll(),
        incomeService.getAll(),
      ]);
      setCounts({ expenses: e.length, income: i.length });
    } catch {
      // ignored
    } finally {
      setLoadingCounts(false);
    }
  }, []);

  useEffect(() => {
    refreshCounts();
  }, [refreshCounts]);

  const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:47821';

  const ping = async () => {
    setPinging(true);
    try {
      const res = await fetch(apiBase + '/health');
      const data = await res.json().catch(() => null);
      if (res.ok && data?.status === 'ok') {
        setPingResult(`ok · db ${data.db}`);
      } else {
        setPingResult(`degraded (${res.status})`);
      }
    } catch {
      setPingResult('unreachable');
    } finally {
      setPinging(false);
    }
  };

  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  const commitName = () => {
    const trimmed = nameDraft.trim();
    if (!trimmed) {
      setNameDraft(displayName);
      setEditingName(false);
      return;
    }
    if (trimmed !== displayName) {
      setDisplayName(trimmed);
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 1400);
    }
    setEditingName(false);
  };

  const commitRate = () => {
    if (rateDraft === null) return;
    const rate = parseAmountInput(rateDraft);
    if (rate > 0) setCopPerUsd(rate);
    setRateDraft(null);
  };

  const initials = (name: string) => {
    const parts = name.trim().split(/[\s_-]+/).filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toLowerCase();
    return (parts[0][0] + parts[1][0]).toLowerCase();
  };

  return (
    <div className="p-6 space-y-6 max-w-4xl">
      <div>
        <Badge variant="default">~/settings.json</Badge>
        <h1 className="mono text-3xl font-bold text-zinc-900 tracking-tight mt-1">
          Settings
        </h1>
        <p className="text-zinc-500 text-sm mt-1">
          Profile, appearance, and developer info
        </p>
      </div>

      {/* Profile */}
      <Card
        title="// profile"
        subtitle="user identity"
        actions={
          savedFlash ? (
            <span className="pill pill-positive">
              <CheckCircle2 size={11} /> saved
            </span>
          ) : !editingName ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setNameDraft(displayName);
                setEditingName(true);
              }}
            >
              <Pencil size={13} />
              <span>edit</span>
            </Button>
          ) : (
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setNameDraft(displayName);
                  setEditingName(false);
                }}
              >
                <X size={13} />
                <span>cancel</span>
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={commitName}
              >
                <Check size={13} />
                <span>save</span>
              </Button>
            </div>
          )
        }
      >
        <div className="flex items-center gap-4">
          <div
            className="mono text-2xl w-14 h-14 rounded-lg flex items-center justify-center font-semibold border transition-colors"
            style={{
              backgroundColor: preset.accentSoft,
              color: preset.accentStrong,
              borderColor: preset.swatch,
            }}
          >
            {editingName ? (
              <Icon size={24} strokeWidth={1.75} />
            ) : (
              <span className="select-none">{initials(displayName)}</span>
            )}
          </div>
          <div className="flex-1 min-w-0">
            {editingName ? (
              <div className="space-y-2">
                <Input
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitName();
                    if (e.key === 'Escape') {
                      setNameDraft(displayName);
                      setEditingName(false);
                    }
                  }}
                  placeholder="your name"
                  autoFocus
                  maxLength={40}
                />
                <div className="mono text-[10px] uppercase tracking-wider text-zinc-400">
                  press <kbd className="px-1 py-0.5 bg-zinc-100 border border-zinc-200 rounded text-zinc-600">enter</kbd> to save · <kbd className="px-1 py-0.5 bg-zinc-100 border border-zinc-200 rounded text-zinc-600">esc</kbd> to cancel
                </div>
              </div>
            ) : (
              <>
                <div className="mono text-base text-zinc-900 font-semibold truncate">
                  {authUser?.email ?? displayName}
                </div>
                <div className="mono text-xs text-zinc-500 truncate">
                  {authUser?.id ?? '—'}
                </div>
                <div className="mt-2 flex items-center gap-2 flex-wrap">
                  <span className="pill pill-muted">
                    role: {authUser?.role ?? 'admin'}
                  </span>
                  <span
                    className="pill"
                    style={{
                      borderColor: preset.swatch,
                      backgroundColor: preset.accentSoft,
                      color: preset.accentStrong,
                    }}
                  >
                    <Icon size={11} strokeWidth={2} />
                    {iconName.toLowerCase()}
                  </span>
                  <span className="pill pill-muted">env: dev</span>
                </div>
              </>
            )}
          </div>
        </div>
      </Card>

      {/* Appearance */}
      <Card title="// appearance" subtitle="theme + identity">
        <div className="space-y-5">
          <div>
            <div className="flex items-center gap-2 mb-2.5">
              {darkMode ? (
                <Moon size={12} className="text-zinc-400" />
              ) : (
                <Sun size={12} className="text-zinc-400" />
              )}
              <span className="mono text-[11px] uppercase tracking-wider text-zinc-600 font-medium">
                mode
              </span>
              <span className="mono text-[10px] text-zinc-400">
                — light / dark
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setDarkMode(false)}
                className={`mono flex items-center gap-3 p-3 rounded-md border transition-all ${
                  !darkMode
                    ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-50 dark:bg-zinc-900'
                    : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600 hover:bg-zinc-50 dark:hover:bg-zinc-900/50'
                }`}
              >
                <span
                  className={`flex items-center justify-center w-8 h-8 rounded-md border ${
                    !darkMode
                      ? 'border-zinc-900 bg-white text-zinc-900'
                      : 'border-zinc-300 dark:border-zinc-700 bg-white text-zinc-700'
                  }`}
                >
                  <Sun size={14} />
                </span>
                <div className="flex-1 text-left">
                  <div
                    className={`text-sm font-medium ${
                      !darkMode ? 'text-zinc-900 dark:text-zinc-100' : 'text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    light
                  </div>
                  <div className="text-[10px] text-zinc-500 dark:text-zinc-500">
                    paper · default
                  </div>
                </div>
                {!darkMode && (
                  <Check size={13} className="text-zinc-900 dark:text-zinc-100" strokeWidth={2.5} />
                )}
              </button>
              <button
                onClick={() => setDarkMode(true)}
                className={`mono flex items-center gap-3 p-3 rounded-md border transition-all ${
                  darkMode
                    ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-50 dark:bg-zinc-900'
                    : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600 hover:bg-zinc-50 dark:hover:bg-zinc-900/50'
                }`}
              >
                <span
                  className={`flex items-center justify-center w-8 h-8 rounded-md border ${
                    darkMode
                      ? 'border-zinc-100 bg-zinc-900 text-zinc-100'
                      : 'border-zinc-300 dark:border-zinc-700 bg-zinc-900 text-zinc-300'
                  }`}
                >
                  <Moon size={14} />
                </span>
                <div className="flex-1 text-left">
                  <div
                    className={`text-sm font-medium ${
                      darkMode ? 'text-zinc-900 dark:text-zinc-100' : 'text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    dark
                  </div>
                  <div className="text-[10px] text-zinc-500 dark:text-zinc-500">
                    phosphor · engineer
                  </div>
                </div>
                {darkMode && (
                  <Check size={13} className="text-zinc-900 dark:text-zinc-100" strokeWidth={2.5} />
                )}
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2 mb-2.5">
              <Palette size={12} className="text-zinc-400" />
              <span className="mono text-[11px] uppercase tracking-wider text-zinc-600 font-medium">
                accent color
              </span>
              <span className="mono text-[10px] text-zinc-400">
                — live preview
              </span>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
              {ACCENT_PRESETS.map((p) => {
                const active = p.key === accentKey;
                return (
                  <button
                    key={p.key}
                    onClick={() => setAccentKey(p.key)}
                    className={`group relative mono flex flex-col items-center gap-1.5 p-2 rounded-md border transition-all ${
                      active
                        ? 'border-zinc-900 bg-zinc-50'
                        : 'border-zinc-200 hover:border-zinc-400 hover:bg-zinc-50'
                    }`}
                    title={`${p.label} · ${p.hint}`}
                  >
                    <span
                      className="w-7 h-7 rounded-md flex items-center justify-center transition-transform group-hover:scale-105"
                      style={{
                        backgroundColor: p.accentSoft,
                        border: `1.5px solid ${p.accent}`,
                      }}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: p.accent }}
                      />
                    </span>
                    <span
                      className={`text-[9px] uppercase tracking-wider ${
                        active ? 'text-zinc-900 font-semibold' : 'text-zinc-500'
                      }`}
                    >
                      {p.label}
                    </span>
                    {active && (
                      <Check
                        size={10}
                        className="absolute top-1 right-1 text-zinc-900"
                        strokeWidth={3}
                      />
                    )}
                  </button>
                );
              })}
            </div>
            <div className="mono text-[10px] text-zinc-400 mt-2">
              current: <span style={{ color: preset.accentStrong }}>{preset.label}</span>
              <span className="text-zinc-300"> · </span>
              <span className="text-zinc-400">{preset.hint}</span>
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2 mb-2.5">
              <User size={12} className="text-zinc-400" />
              <span className="mono text-[11px] uppercase tracking-wider text-zinc-600 font-medium">
                avatar icon
              </span>
              <span className="mono text-[10px] text-zinc-400">
                — click to swap
              </span>
            </div>
            <div className="grid grid-cols-8 gap-1.5">
              {ICON_OPTIONS.map((opt) => {
                const Comp = opt.component;
                const active = opt.name === iconName;
                return (
                  <button
                    key={opt.name}
                    onClick={() => setIconName(opt.name)}
                    className={`aspect-square flex items-center justify-center rounded-md border transition-all ${
                      active
                        ? 'border-zinc-900'
                        : 'border-zinc-200 hover:border-zinc-400 hover:bg-zinc-50'
                    }`}
                    style={
                      active
                        ? {
                            backgroundColor: preset.accentSoft,
                            color: preset.accentStrong,
                          }
                        : { color: '#52525b' }
                    }
                    title={opt.name}
                  >
                    <Comp size={16} strokeWidth={active ? 2 : 1.75} />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-zinc-100">
            <div className="mono text-[10px] text-zinc-400">
              saved automatically · persisted in localStorage
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                resetPrefs();
                setSavedFlash(true);
                setTimeout(() => setSavedFlash(false), 1400);
              }}
            >
              <RotateCcw size={12} />
              <span>reset to defaults</span>
            </Button>
          </div>
        </div>
      </Card>

      {/* Currency */}
      <Card title="// currency" subtitle="how amounts are displayed">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { code: 'COP', hint: 'colombian pesos' },
                { code: 'USD', hint: 'us dollars' },
              ] as const
            ).map((option) => {
              const active = option.code === currency;
              return (
                <button
                  key={option.code}
                  onClick={() => setCurrency(option.code)}
                  aria-pressed={active}
                  className={`mono flex items-center gap-3 p-3 rounded-md border transition-all ${
                    active
                      ? 'border-zinc-900 dark:border-zinc-100 bg-zinc-50 dark:bg-zinc-900'
                      : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600 hover:bg-zinc-50 dark:hover:bg-zinc-900/50'
                  }`}
                >
                  <DollarSign size={14} className="text-zinc-500" />
                  <div className="flex-1 text-left">
                    <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      {option.code}
                    </div>
                    <div className="text-[10px] text-zinc-500">{option.hint}</div>
                  </div>
                  {active && (
                    <Check size={13} className="text-zinc-900 dark:text-zinc-100" strokeWidth={2.5} />
                  )}
                </button>
              );
            })}
          </div>
          <Input
            label="exchange rate (COP per 1 USD)"
            inputMode="numeric"
            value={rateDraft ?? formatAmountInput(String(Math.round(copPerUsd)))}
            onChange={(e) => setRateDraft(formatAmountInput(e.target.value))}
            onBlur={commitRate}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitRate();
              if (e.key === 'Escape') setRateDraft(null);
            }}
          />
          <div className="mono text-[10px] text-zinc-400">
            amounts are entered and stored in COP · USD mode converts them for display
          </div>
        </div>
      </Card>

      {/* API / Backend */}
      <Card
        title="// backend"
        subtitle="NestJS + MongoDB"
        actions={
          <Button variant="outline" size="sm" onClick={ping} disabled={pinging}>
            <Server size={13} />
            <span>{pinging ? 'pinging…' : 'ping api'}</span>
          </Button>
        }
      >
        <div className="space-y-3 mono text-sm">
          <div className="flex items-center justify-between gap-3 p-3 bg-zinc-50 border border-zinc-200 rounded-md">
            <div className="min-w-0 flex-1">
              <div className="text-[10px] uppercase tracking-wider text-zinc-500">
                api base
              </div>
              <code className="text-zinc-900 text-xs break-all">{apiBase}</code>
            </div>
            <button
              onClick={() => copy(apiBase)}
              className="p-1.5 text-zinc-400 hover:text-zinc-900"
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
            </button>
          </div>

          {pingResult && (
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-500">status</span>
              <span
                className={`pill ${
                  pingResult.startsWith('ok')
                    ? 'pill-positive'
                    : 'pill-negative'
                }`}
              >
                {pingResult}
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="p-3 bg-white border border-zinc-200 rounded-md">
              <div className="text-[10px] uppercase tracking-wider text-zinc-500">
                expenses
              </div>
              <div className="text-lg font-semibold text-zinc-900 tabular-nums mt-1">
                {loadingCounts ? '…' : counts.expenses}
              </div>
            </div>
            <div className="p-3 bg-white border border-zinc-200 rounded-md">
              <div className="text-[10px] uppercase tracking-wider text-zinc-500">
                income
              </div>
              <div className="text-lg font-semibold text-zinc-900 tabular-nums mt-1">
                {loadingCounts ? '…' : counts.income}
              </div>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={refreshCounts}>
            refresh counts
          </Button>
        </div>
      </Card>

      {/* Notifications (placeholder) */}
      <Card title="// notifications" subtitle="not implemented yet">
        <div className="space-y-3 text-sm">
          <label className="flex items-center justify-between gap-3 cursor-not-allowed opacity-60">
            <div>
              <div className="text-zinc-900 font-medium">
                Daily summary email
              </div>
              <div className="text-zinc-500 text-xs">
                Receive a daily digest at 8pm Bogotá
              </div>
            </div>
            <input type="checkbox" disabled className="w-4 h-4 accent-violet-600" />
          </label>
          <label className="flex items-center justify-between gap-3 cursor-not-allowed opacity-60">
            <div>
              <div className="text-zinc-900 font-medium">Budget alerts</div>
              <div className="text-zinc-500 text-xs">
                Notify when monthly spending exceeds a threshold
              </div>
            </div>
            <input type="checkbox" disabled className="w-4 h-4 accent-violet-600" />
          </label>
        </div>
      </Card>

      {/* Developer info */}
      <Card
        title="// build"
        subtitle="runtime + tooling"
        actions={
          <span
            className="pill"
            style={{
              borderColor: preset.swatch,
              backgroundColor: preset.accentSoft,
              color: preset.accentStrong,
            }}
          >
            <Code2 size={11} /> engineer-mode
          </span>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mono text-xs">
          <KV label="frontend" value="React 19 + Vite 8" />
          <KV label="styling" value="Tailwind CSS 4" />
          <KV label="state" value="zustand 5" />
          <KV label="charts" value="recharts 3" />
          <KV label="backend" value="NestJS 11" />
          <KV label="database" value="MongoDB Atlas" />
          <KV label="currency" value={currency} />
          <KV label="timezone" value="America/Bogota" />
        </div>
      </Card>

      {/* Danger zone */}
      <Card title="// danger zone" subtitle="destructive actions">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-zinc-900 font-medium text-sm">
                Sign out
              </div>
              <div className="text-zinc-500 text-xs">
                End the current session and clear the JWT
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                authLogout();
                navigate('/login', { replace: true });
              }}
            >
              <LogOut size={13} />
              <span>sign out</span>
            </Button>
          </div>
          <div className="border-t border-zinc-100" />
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-zinc-900 font-medium text-sm">
                Clear local cache
              </div>
              <div className="text-zinc-500 text-xs">
                Resets all stores and reloads
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (window.confirm('Reset everything?')) {
                  localStorage.clear();
                  window.location.reload();
                }
              }}
            >
              <Trash2 size={13} />
              <span>reset</span>
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
};

const KV: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="flex items-center justify-between p-2.5 bg-zinc-50 border border-zinc-200 rounded">
    <span className="text-zinc-500">{label}</span>
    <span className="text-zinc-900">{value}</span>
  </div>
);
