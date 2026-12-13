import { Filter, RotateCcw, Search } from 'lucide-react';
import type { EventSearchParams } from '../types';

interface EventFiltersProps {
  filters: EventSearchParams;
  onChange: (next: EventSearchParams) => void;
  onSearch: () => void;
  onReset: () => void;
}

export function EventFilters({ filters, onChange, onSearch, onReset }: EventFiltersProps) {
  const update = (key: keyof EventSearchParams, value: string) => {
    onChange({ ...filters, [key]: value });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSearch();
      }}
      className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4 sm:p-5 shadow-xl"
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
          <Filter className="h-4 w-4 text-indigo-400" />
          <span>Search & Filter Events</span>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Filters
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <input
          type="text"
          aria-label="Search by event name"
          placeholder="Search event name..."
          value={filters.name ?? ''}
          onChange={(e) => update('name', e.target.value)}
          className="rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
        />

        <input
          type="text"
          aria-label="Filter by venue"
          placeholder="Venue or arena..."
          value={filters.venue ?? ''}
          onChange={(e) => update('venue', e.target.value)}
          className="rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
        />

        <select
          aria-label="Filter by category"
          value={filters.category ?? ''}
          onChange={(e) => update('category', e.target.value)}
          className="rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
        >
          <option value="">All Categories</option>
          <option value="concert">Concert</option>
          <option value="conference">Conference</option>
          <option value="sports">Sports</option>
          <option value="theatre">Theatre</option>
        </select>

        <div className="flex gap-2">
          <input
            type="number"
            min="0"
            step="1"
            aria-label="Minimum price"
            placeholder="Min $"
            value={filters.minPrice ?? ''}
            onChange={(e) => update('minPrice', e.target.value)}
            className="w-1/2 rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
          <input
            type="number"
            min="0"
            step="1"
            aria-label="Maximum price"
            placeholder="Max $"
            value={filters.maxPrice ?? ''}
            onChange={(e) => update('maxPrice', e.target.value)}
            className="w-1/2 rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="sm:col-span-2 lg:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-xs text-slate-400">
            <span className="shrink-0 font-medium">From:</span>
            <input
              type="date"
              aria-label="Start date"
              value={filters.startDate ?? ''}
              onChange={(e) => update('startDate', e.target.value)}
              className="w-full bg-transparent text-sm text-white focus:outline-none"
            />
          </label>
          <label className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-xs text-slate-400">
            <span className="shrink-0 font-medium">To:</span>
            <input
              type="date"
              aria-label="End date"
              value={filters.endDate ?? ''}
              onChange={(e) => update('endDate', e.target.value)}
              className="w-full bg-transparent text-sm text-white focus:outline-none"
            />
          </label>
        </div>

        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/20 transition"
        >
          <Search className="h-4 w-4" />
          Apply Filters
        </button>
      </div>
    </form>
  );
}
