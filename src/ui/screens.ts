/**
 * DOM overlay screens: title, REVIEW REJECTED (death), BUG SLAIN (victory).
 * Text rendered via DOM for crisp serif typography + CSS animations.
 */
export class Screens {
  private el: HTMLElement;

  constructor(overlay: HTMLElement) {
    this.el = overlay;
  }

  showTitle(): void {
    this.el.className = 'visible shroud';
    this.el.innerHTML = `
      <div class="title-name">THE BURROW</div>
      <div class="title-sub">Trial of the Last Reviewer</div>
      <div class="title-lore">
        The Corrupted Repository has fallen silent. Every build is broken,
        every branch devoured. Deep below, GLITCHMAW — The Unhandled Exception —
        gnaws at the last clean commit.<br /><br />
        You are Sir Hopsalot, the Last Reviewer. Descend. Review. Reject the bug.
      </div>
      <div class="title-prompt">— Press ENTER to begin the review —</div>
      <div class="title-controls">
        WASD / Arrows: move &nbsp;·&nbsp; SPACE: roll &nbsp;·&nbsp; J: light attack
        &nbsp;·&nbsp; K: heavy attack &nbsp;·&nbsp; H: drink flask
      </div>
    `;
  }

  showDeath(deathCount: number): void {
    this.el.className = 'visible shroud';
    this.el.innerHTML = `
      <div class="death-banner">REVIEW REJECTED</div>
      <div class="death-sub">The bug remains unhandled. The repository darkens.</div>
      <div class="death-count">deaths: ${deathCount}</div>
      <div class="death-prompt">— Press ENTER to resubmit —</div>
    `;
  }

  showVictory(): void {
    this.el.className = 'visible shroud';
    this.el.innerHTML = `
      <div class="victory-banner">BUG SLAIN — CHANGES MERGED</div>
      <div class="victory-sub">
        The Corrupted Repository breathes again. Builds turn green across the land.<br />
        Sir Hopsalot's review shall be remembered.
      </div>
      <div class="victory-prompt">— Press ENTER to face the bug anew —</div>
    `;
  }

  hide(): void {
    this.el.className = '';
    this.el.innerHTML = '';
  }
}