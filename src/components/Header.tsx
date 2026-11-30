import React from "react";
import {
  FilePlus,
  FolderPlus,
  HelpCircle,
  Moon,
  Search,
  Settings,
  Sparkles,
  Sun,
  SunMoon,
  X,
} from "lucide-react";
import type { ThemeMode } from "../types/document";

interface HeaderProps {
  query: string;
  onQueryChange: (val: string) => void;
  searchInputRef: React.RefObject<HTMLInputElement>;
  theme: ThemeMode;
  onCycleTheme: () => void;
  onAddFiles: () => void;
  onAddFolder: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onLoadDemo: () => void;
  isDesktop: boolean;
  hasDocs: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  query,
  onQueryChange,
  searchInputRef,
  theme,
  onCycleTheme,
  onAddFiles,
  onAddFolder,
  onOpenSettings,
  onOpenHelp,
  onLoadDemo,
  isDesktop,
  hasDocs,
}) => {
  const ThemeIcon = theme === "light" ? Sun : theme === "dark" ? Moon : SunMoon;

  return (
    <header className="df-header">
      <div className="df-header-inner">
        <div className="df-brand">
          <div className="df-brand-logo" aria-hidden="true">
            <Sparkles size={16} />
          </div>
          <span>Docfinder</span>
          <span className="df-env-badge">{isDesktop ? "Desktop" : "Web Vault"}</span>
        </div>

        <label className="df-search-wrap" aria-label="Search documents">
          <Search className="df-search-icon" size={17} />
          <input
            ref={searchInputRef}
            className="df-search-input"
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search naturally (salary, doctor, flight) or try type:pdf cat:tax expiring:soon"
            autoComplete="off"
          />
          <div className="df-search-actions">
            {query ? (
              <button
                type="button"
                className="df-icon-btn"
                onClick={() => onQueryChange("")}
                title="Clear search"
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            ) : (
              <span className="df-kbd">/</span>
            )}
            <button
              type="button"
              className="df-icon-btn"
              onClick={onOpenHelp}
              title="Search syntax & keyboard shortcuts"
              aria-label="Search syntax help"
            >
              <HelpCircle size={15} />
            </button>
          </div>
        </label>

        <button
          type="button"
          className="df-btn"
          onClick={onCycleTheme}
          title={`Theme: ${theme}`}
          aria-label="Switch color theme"
        >
          <ThemeIcon size={16} />
        </button>

        <button
          type="button"
          className="df-btn"
          onClick={onOpenSettings}
          title="Vault settings & export"
          aria-label="Settings"
        >
          <Settings size={16} />
        </button>

        {!hasDocs && (
          <button type="button" className="df-btn" onClick={onLoadDemo}>
            <Sparkles size={15} />
            Demo Vault
          </button>
        )}

        <button type="button" className="df-btn" onClick={onAddFiles}>
          <FilePlus size={16} />
          Add files
        </button>

        <button type="button" className="df-btn primary" onClick={onAddFolder}>
          <FolderPlus size={16} />
          Add folder
        </button>
      </div>
    </header>
  );
};
