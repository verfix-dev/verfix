'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BarChart2, Plus } from 'lucide-react';
import { useWorkspace } from '@/context/WorkspaceContext';
import ExecutionList from './ExecutionList';


export default function WorkbenchSidebar() {
  const pathname = usePathname();
  const {
    showNewJob,
    setShowNewJob,
    setSelected,
    sidebarCollapsed,
  } = useWorkspace();

  const handleNewVerificationClick = () => {
    setShowNewJob(true);
    setSelected(null);
  };

  const handleBrandClick = () => {
    setShowNewJob(false);
    setSelected(null);
  };

  return (
    <aside 
      className="sidebar-panel workbench-sidebar" 
      data-collapsed={sidebarCollapsed} 
      aria-label="Dashboard sidebar"
    >
      {/* Brand Header */}
      <div className="sidebar-brand-header">
        <Link href="/" className="sidebar-brand-link" onClick={handleBrandClick}>
          <Image src="/logo.png" width={28} height={28} unoptimized alt="Verfix" className="brand-mark" style={{ objectFit: 'contain' }} />
          <div className="brand-text-container">
            <div className="brand-name">Verfix</div>
            <div className="brand-subtitle">Verification runtime</div>
          </div>
        </Link>
      </div>

      {/* Primary Action */}
      <div className="sidebar-action-container">
        {sidebarCollapsed ? (
          <Link
            href="/?new=true"
            className="sidebar-action-button-collapsed"
            onClick={handleNewVerificationClick}
            data-active={showNewJob}
            aria-label="New verification"
            title="New verification"
          >
            <Plus size={14} aria-hidden="true" />
          </Link>
        ) : (
          <Link
            href="/?new=true"
            className="sidebar-action-button"
            onClick={handleNewVerificationClick}
            data-active={showNewJob}
          >
            <Plus size={15} aria-hidden="true" />
            <span>New verification</span>
          </Link>
        )}
      </div>

      {/* History Area */}
      <div className="sidebar-history-wrapper" aria-hidden={sidebarCollapsed}>
        {!sidebarCollapsed && (
          <ExecutionList />
        )}
      </div>

      {/* Footer Area */}
      <div className="sidebar-footer">
        {sidebarCollapsed ? (
          <Link
            href="/metrics"
            className="sidebar-footer-link-collapsed"
            data-active={pathname === '/metrics'}
            aria-label="Metrics & Health"
            title="Metrics & Health"
          >
            <BarChart2 size={16} aria-hidden="true" />
          </Link>
        ) : (
          <>
            <Link
              href="/metrics"
              className="sidebar-footer-link"
              data-active={pathname === '/metrics'}
            >
              <BarChart2 size={15} aria-hidden="true" />
              <span>Metrics & Health</span>
            </Link>
            <div className="sidebar-os-strip">
              <a href="https://github.com/verfix-dev/verfix" target="_blank" rel="noreferrer" className="sidebar-os-link">
                GitHub
              </a>
              <span className="sidebar-os-sep">·</span>
              <a href="https://verfix.dev/docs/" target="_blank" rel="noreferrer" className="sidebar-os-link">
                Docs
              </a>
              <span className="sidebar-os-sep">·</span>
              <a href="https://github.com/verfix-dev/verfix/issues" target="_blank" rel="noreferrer" className="sidebar-os-link">
                Feedback
              </a>
              <span className="sidebar-os-version">v{process.env.NEXT_PUBLIC_APP_VERSION}</span>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
