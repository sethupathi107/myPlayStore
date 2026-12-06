import { useCallback, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { Activity, Code, Command, Library, LogOut, ShieldCheck, UserRound } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { Popover } from "../components/Popover";
import { resetCatalog } from "../lib/catalog";
import { openCommandPalette } from "../features/search/CommandPalette";
import { Avatar } from "./Avatar";

const NAV_KEYS = ["ArrowDown", "ArrowUp", "Home", "End"];

export function AccountMenu() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  async function signOut() {
    close();
    await logout();
    resetCatalog();
    navigate("/login", { replace: true });
    toast("You've been signed out");
  }
  function onKeyDown(event) {
    if (event.key === "Tab") {
      flushSync(close);
      buttonRef.current?.focus();
      return;
    }
    if (!NAV_KEYS.includes(event.key)) return;
    event.preventDefault();
    const items = [...menuRef.current.querySelectorAll(".menu__item")];
    const index = items.indexOf(document.activeElement);
    const step = event.key === "ArrowDown" ? 1 : -1;
    items[event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (index + step + items.length) % items.length]?.focus();
  }
  function toggle() {
    setOpen((value) => {
      if (!value) requestAnimationFrame(() => menuRef.current?.querySelector(".menu__item")?.focus());
      return !value;
    });
  }
  const item = (to, Icon, label) => (
    <Link role="menuitem" to={to} className="menu__item" onClick={close}>
      <Icon size={17} aria-hidden="true" />
      {label}
    </Link>
  );
  const openPalette = () => {
    close();
    openCommandPalette();
  };
  return (
    <div className="popover-anchor">
      <button ref={buttonRef} type="button" className="avatar-btn" aria-haspopup="menu" aria-expanded={open} aria-label="Account menu" onClick={toggle}>
        <Avatar user={user} size={32} />
      </button>
      <Popover open={open} onClose={close} label="Account" role="presentation" width={268} returnFocusRef={buttonRef}>
        <div className="menu" role="menu" aria-label="Account" ref={menuRef} onKeyDown={onKeyDown}>
          <div className="menu__header">
            <Avatar user={user} size={38} />
            <div className="account-menu__who">
              <span className="account-menu__email truncate">{user?.email}</span>
              <span className="account-menu__role">{isAdmin ? "Administrator" : "Member"}</span>
            </div>
          </div>
          <div className="menu__sep" role="separator" />
          {item("/account", UserRound, "Account")}
          {item("/library", Library, "Library")}
          {item("/developer", Code, "Your apps")}
          {isAdmin ? item("/admin", ShieldCheck, "Admin") : null}
          {isAdmin ? item("/monitor", Activity, "API monitor") : null}
          <div className="menu__sep" role="separator" />
          <button type="button" role="menuitem" className="menu__item account-menu__palette" onClick={openPalette}>
            <Command size={17} aria-hidden="true" />
            Quick actions
            <span className="account-menu__kbd">
              <kbd>{/Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent) ? "⌘" : "Ctrl"}</kbd>
              <kbd>K</kbd>
            </span>
          </button>
          <button type="button" role="menuitem" className="menu__item menu__item--danger" onClick={signOut}>
            <LogOut size={17} aria-hidden="true" />
            Sign out
          </button>
        </div>
      </Popover>
    </div>
  );
}
