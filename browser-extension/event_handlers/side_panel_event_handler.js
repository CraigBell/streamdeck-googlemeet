/**
 * Manages different tabs within the sidepanel pop-out of the Meet UI.
 */
class SidepanelEventHandler extends SDEventHandler {

  _debug = false;

  _log = (...args) => {
    if (this._debug) {
      console.log("[meet-bridge][sidepanel]", ...args);
    }
  }

  _isExcludedControl = (element) => {
    if (!element) {
      return true;
    }
    const text = ((element.textContent || "") + " " + (element.getAttribute ? (element.getAttribute("aria-label") || "") : "") + " " + (element.getAttribute ? (element.getAttribute("title") || "") : "")).toLowerCase();
    const blockedHints = [
      "call feature notifications",
      "feature notifications and actions",
      "press the down arrow to open the hover tray",
      "hover tray",
      "notifications and actions",
    ];
    return blockedHints.some((hint) => text.includes(hint));
  }

  _isLikelyVisible = (element) => {
    if (!element) {
      return false;
    }
    const style = window.getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden") {
      return false;
    }
    if (element.getClientRects && element.getClientRects().length > 0) {
      return true;
    }
    const rect = element.getBoundingClientRect();
    return rect.width > 0 || rect.height > 0;
  }

  _findClickableAncestor = (element) => {
    if (!element) {
      return null;
    }

    let current = element;
    while (current && current !== document.body) {
      const tag = (current.tagName || "").toLowerCase();
      const role = (current.getAttribute && current.getAttribute("role")) || "";
      const ariaLabel = (current.getAttribute && current.getAttribute("aria-label")) || "";
      const hasPanelId = Boolean(current.getAttribute && current.getAttribute("data-panel-id"));
      const hasJsAction = Boolean(current.getAttribute && current.getAttribute("jsaction"));
      const tabIndex = current.tabIndex;

      const isInteractive = (
        tag === "button" ||
        role.toLowerCase() === "button" ||
        Boolean(ariaLabel) ||
        hasPanelId ||
        (hasJsAction && tabIndex >= 0) ||
        tabIndex === 0
      );

      if (isInteractive) {
        return current;
      }
      current = current.parentElement;
    }
    return null;
  }

  _getSidepanelCandidates = (sidepanelTabId) => {
    const tabId = String(sidepanelTabId);
    const selectors = [
      `[jsname="A5il2e"][data-panel-id="${tabId}"]`,
      `[data-panel-id="${tabId}"]`,
      `[aria-controls*="sidePanel"][data-panel-id="${tabId}"]`,
      `[aria-controls*="panel"][data-panel-id="${tabId}"]`,
    ];

    const candidates = [];
    const seen = new Set();
    for (const selector of selectors) {
      for (const element of document.querySelectorAll(selector)) {
        if (!seen.has(element)) {
          seen.add(element);
          candidates.push(element);
        }
      }
    }
    this._log("panel candidates", sidepanelTabId, candidates.length);
    return candidates;
  }

  _toggleByAriaLabel = (labelHints, excludeHints = []) => {
    const labels = Array.from(document.querySelectorAll("[aria-label]"));
    const match = labels.find((element) => {
      if (!this._isLikelyVisible(element) || this._isExcludedControl(element)) {
        return false;
      }
      const ariaLabel = (element.getAttribute("aria-label") || "").toLowerCase();
      if (!ariaLabel) {
        return false;
      }
      if (excludeHints.some((hint) => ariaLabel.includes(hint))) {
        return false;
      }
      return labelHints.some((hint) => ariaLabel.includes(hint));
    });
    if (match) {
      this._log("aria match", match.getAttribute("aria-label"));
      match.click();
      return true;
    }
    this._log("no aria match", labelHints);
    return false;
  }

  _toggleByTitle = (labelHints, excludeHints = []) => {
    const titled = Array.from(document.querySelectorAll("[title]"));
    const match = titled.find((element) => {
      if (!this._isLikelyVisible(element) || this._isExcludedControl(element)) {
        return false;
      }
      const title = (element.getAttribute("title") || "").toLowerCase();
      if (!title) {
        return false;
      }
      if (excludeHints.some((hint) => title.includes(hint))) {
        return false;
      }
      return labelHints.some((hint) => title.includes(hint));
    });
    if (match) {
      const clickable = this._findClickableAncestor(match) || match;
      this._log("title match", match.getAttribute("title"), "clicking", clickable.tagName);
      clickable.click();
      return true;
    }
    this._log("no title match", labelHints);
    return false;
  }

  _toggleByText = (labelHints, excludeHints = []) => {
    const nodes = Array.from(document.querySelectorAll("button,[role='button'],[aria-label],[title],[jsaction],[tabindex],div,span"));
    const match = nodes.find((element) => {
      if (!this._isLikelyVisible(element)) {
        return false;
      }
      const text = (element.textContent || "").toLowerCase().trim();
      if (!text || text.length > 80) {
        return false;
      }
      if (excludeHints.some((hint) => text.includes(hint))) {
        return false;
      }
      return labelHints.some((hint) => text.includes(hint));
    });
    if (match) {
      const descendantButton = match.querySelector && match.querySelector('button,[role="button"],[aria-label],[data-panel-id]');
      const clickable = this._findClickableAncestor(match) || descendantButton || match;
      if (this._isExcludedControl(clickable)) {
        this._log("text match excluded", (match.textContent || "").trim(), clickable.getAttribute ? (clickable.getAttribute("aria-label") || "") : "");
        return false;
      }
      this._log("text match", (match.textContent || "").trim(), "clicking", clickable.tagName, clickable.getAttribute ? (clickable.getAttribute("aria-label") || clickable.getAttribute("role") || "") : "");
      clickable.click();
      return true;
    }
    this._log("no text match", labelHints);
    return false;
  }

  _toggleByPanelId = (panelId, labelHints = []) => {
    const candidates = this._getSidepanelCandidates(panelId);
    for (const element of candidates) {
      if (!this._isLikelyVisible(element) || this._isExcludedControl(element)) {
        continue;
      }
      const label = (element.getAttribute("aria-label") || "").toLowerCase();
      if (labelHints.length > 0 && label && !labelHints.some((hint) => label.includes(hint))) {
        continue;
      }
      this._log("panel-id click", panelId, label || "(no aria-label)");
      element.click();
      return true;
    }
    this._log("panel-id no match", panelId, labelHints);
    return false;
  }

  _sendShortcut = (key) => {
    // Meet side-panel shortcuts:
    // macOS: Cmd+Alt+<key>, Windows/ChromeOS: Ctrl+Alt+<key>
    const dispatch = (type, withMeta, withCtrl) => {
      const event = new KeyboardEvent(type, {
        key,
        code: `Key${key.toUpperCase()}`,
        altKey: true,
        metaKey: withMeta,
        ctrlKey: withCtrl,
        bubbles: true,
        cancelable: true,
      });
      document.dispatchEvent(event);
      if (document.activeElement) {
        document.activeElement.dispatchEvent(event);
      }
      window.dispatchEvent(event);
    };
    this._log("shortcut dispatch", key);
    dispatch("keydown", true, false);
    dispatch("keyup", true, false);
    dispatch("keydown", false, true);
    dispatch("keyup", false, true);
  }

  _toggleParticipantsByKnownMeetSelector = () => {
    // Observed in newer Meet UI: inner span for People tab icon.
    const icon = document.querySelector('span[jsname="WyRtCb"]');
    if (!icon) {
      this._log("known people icon selector not found", 'span[jsname="WyRtCb"]');
      return false;
    }

    const clickable = icon.closest('button,[role="button"],div[tabindex],div[jsaction]');
    if (!clickable || this._isExcludedControl(clickable) || !this._isLikelyVisible(clickable)) {
      this._log("known people selector found icon but no usable clickable ancestor");
      return false;
    }

    this._log("known people selector click", clickable.tagName, clickable.getAttribute ? (clickable.getAttribute("aria-label") || clickable.getAttribute("role") || "") : "");
    clickable.click();
    return true;
  }

  _toggleParticipantsControl = () => {
    const positiveHints = ["everyone", "participants", "attendees", "people"];
    const negativeHints = ["chat", "message", "messages", "in-call message", "in call message"];

    if (this._toggleParticipantsByKnownMeetSelector()) {
      return true;
    }
    if (this._toggleByAriaLabel(positiveHints, negativeHints)) {
      return true;
    }
    if (this._toggleByTitle(positiveHints, negativeHints)) {
      return true;
    }
    if (this._toggleByText(positiveHints, negativeHints)) {
      return true;
    }

    return false;
  }

  _toggleSidepanel = (sidepanelTabId) => {
    this._log("toggle request", sidepanelTabId);

    // Participants
    if (sidepanelTabId === 1) {
      if (this._toggleParticipantsControl()) {
        return;
      }

      const hints = ["everyone", "participants", "people", "attendees"];
      if (this._toggleByPanelId(1, hints)) {
        return;
      }
      for (const altId of [3, 4, 5]) {
        if (this._toggleByPanelId(altId, hints)) {
          return;
        }
      }

      this._sendShortcut("p");
      return;
    }

    // Chat
    if (sidepanelTabId === 2) {
      const hints = ["chat", "in-call messages", "in call messages", "messages"];
      if (this._toggleByAriaLabel(hints)) {
        return;
      }
      if (this._toggleByPanelId(2, hints)) {
        return;
      }
      for (const altId of [3, 4, 5]) {
        if (this._toggleByPanelId(altId, hints)) {
          return;
        }
      }
      this._sendShortcut("c");
      return;
    }

    // Generic handling for any future sidepanel actions.
    const sidepanelCandidates = this._getSidepanelCandidates(sidepanelTabId);
    const sidepanelToggleButton = sidepanelCandidates.find((element) =>
      this._isLikelyVisible(element)
    );
    if (sidepanelToggleButton) {
      this._log("generic panel click", sidepanelTabId);
      sidepanelToggleButton.click();
      return;
    }

    this._throwNotFoundError();
  }

  _throwNotFoundError = () => {
    this._log("controls not found");
    throw new ControlsNotFoundError("No sidepanel control buttons found!");
  }

}
