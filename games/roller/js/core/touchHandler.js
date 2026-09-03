// TouchHandler - Invisible context-aware touch input controller
// Detects two interaction modes dynamically anywhere on the screen:
//   1. Joystick mode  - touch held > 150ms OR dragged > 15px
//   2. Tap action     - released within 150ms AND drift <= 15px (triggers dash/activate)
class TouchHandler {
    constructor(canvas, target) {
        this.canvas = canvas;
        this.target = target;            // object exposing touchInput + onTap
        this.activeTouches = new Map();  // touchId -> { startX, startY, startTime, originX, originY, mode }
        this.dragThreshold = 15;
        this.holdDuration = 150;         // ms

        // Bound handlers
        this._onTouchStart = this._onTouchStart.bind(this);
        this._onTouchMove = this._onTouchMove.bind(this);
        this._onTouchEnd = this._onTouchEnd.bind(this);
        this._onTouchCancel = this._onTouchEnd.bind(this);

        this._enabled = false;
    }

    isSupported() {
        return ('ontouchstart' in window) || (navigator.maxTouchPoints && navigator.maxTouchPoints > 0);
    }

    enable() {
        if (this._enabled) return;
        this._enabled = true;
        const opts = { passive: false };
        this.canvas.addEventListener('touchstart', this._onTouchStart, opts);
        this.canvas.addEventListener('touchmove', this._onTouchMove, opts);
        this.canvas.addEventListener('touchend', this._onTouchEnd, opts);
        this.canvas.addEventListener('touchcancel', this._onTouchCancel, opts);
        // Also support mouse as fallback for desktop testing
        this.canvas.addEventListener('mousedown', this._onMouseDown.bind(this));
        this.canvas.addEventListener('mousemove', this._onMouseMove.bind(this));
        this.canvas.addEventListener('mouseup', this._onMouseUp.bind(this));
    }

    disable() {
        if (!this._enabled) return;
        this._enabled = false;
        this.canvas.removeEventListener('touchstart', this._onTouchStart);
        this.canvas.removeEventListener('touchmove', this._onTouchMove);
        this.canvas.removeEventListener('touchend', this._onTouchEnd);
        this.canvas.removeEventListener('touchcancel', this._onTouchCancel);
        this._resetInput();
    }

    _resetInput() {
        if (!this.target) return;
        this.target.touchInput.x = 0;
        this.target.touchInput.y = 0;
        this.target.touchInput.active = false;
        this.activeTouches.clear();
    }

    _onTouchStart(e) {
        e.preventDefault();
        for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            const rect = this.canvas.getBoundingClientRect();
            const localX = t.clientX - rect.left;
            const localY = t.clientY - rect.top;
            this.activeTouches.set(t.identifier, {
                startX: localX,
                startY: localY,
                currentX: localX,
                currentY: localY,
                originX: localX,
                originY: localY,
                startTime: performance.now(),
                mode: 'pending',   // 'pending' | 'joystick'
                moved: false
            });
        }
    }

    _onTouchMove(e) {
        e.preventDefault();
        for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            const entry = this.activeTouches.get(t.identifier);
            if (!entry) continue;
            const rect = this.canvas.getBoundingClientRect();
            const localX = t.clientX - rect.left;
            const localY = t.clientY - rect.top;
            entry.currentX = localX;
            entry.currentY = localY;

            const dx = entry.currentX - entry.startX;
            const dy = entry.currentY - entry.startY;
            const drift = Math.sqrt(dx * dx + dy * dy);
            const heldMs = performance.now() - entry.startTime;

            // Promote to joystick if held long enough or drifted far enough
            if (entry.mode === 'pending') {
                if (drift > this.dragThreshold || heldMs > this.holdDuration) {
                    entry.mode = 'joystick';
                    entry.moved = true;
                    // Reset origin so the vector starts from current finger position
                    // (we want direction relative to initial contact, but the spec
                    //  says "origin" is the initial contact - so re-anchor to the
                    //  first frame the gesture becomes a joystick).
                    entry.originX = entry.currentX;
                    entry.originY = entry.currentY;
                    entry.startX = entry.currentX;
                    entry.startY = entry.currentY;
                }
            }

            if (entry.mode === 'joystick') {
                this._updateAnalog(entry);
            }
        }
    }

    _onTouchEnd(e) {
        e.preventDefault();
        for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            const entry = this.activeTouches.get(t.identifier);
            if (!entry) continue;
            const heldMs = performance.now() - entry.startTime;
            const dx = (entry.currentX - entry.startX);
            const dy = (entry.currentY - entry.startY);
            const drift = Math.sqrt(dx * dx + dy * dy);

            // Tap = short hold, minimal drift, never promoted to joystick
            if (entry.mode === 'pending' && heldMs <= this.holdDuration && drift <= this.dragThreshold) {
                this._triggerTap();
            }

            this.activeTouches.delete(t.identifier);
        }

        // If no more joystick touches remain, reset the input
        this._refreshActiveJoystick();
    }

    _updateAnalog(entry) {
        if (!this.target) return;
        // Direction relative to origin
        const dx = entry.currentX - entry.originX;
        const dy = entry.currentY - entry.originY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const maxRadius = 120; // analog saturation distance in pixels
        const norm = dist > 0 ? Math.min(1, dist / maxRadius) : 0;
        if (dist < 0.0001) {
            this.target.touchInput.x = 0;
            this.target.touchInput.y = 0;
            this.target.touchInput.active = false;
        } else {
            this.target.touchInput.x = (dx / dist) * norm;
            this.target.touchInput.y = (dy / dist) * norm;
            this.target.touchInput.active = true;
            this.target.touchInput.aimX = entry.currentX;
            this.target.touchInput.aimY = entry.currentY;
        }
    }

    _refreshActiveJoystick() {
        let hasJoystick = false;
        let lastEntry = null;
        for (const entry of this.activeTouches.values()) {
            if (entry.mode === 'joystick') {
                hasJoystick = true;
                lastEntry = entry;
            }
        }
        if (!hasJoystick) {
            if (this.target) {
                this.target.touchInput.x = 0;
                this.target.touchInput.y = 0;
                this.target.touchInput.active = false;
            }
        } else if (lastEntry) {
            this._updateAnalog(lastEntry);
        }
    }

    _triggerTap() {
        if (!this.target || typeof this.target.onTap !== 'function') return;
        this.target.onTap();
    }

    // -------- Mouse fallback for desktop testing --------
    _mouseEntry = null;

    _onMouseDown(e) {
        if (this._mouseEntry) return;
        const rect = this.canvas.getBoundingClientRect();
        const localX = e.clientX - rect.left;
        const localY = e.clientY - rect.top;
        this._mouseEntry = {
            startX: localX,
            startY: localY,
            currentX: localX,
            currentY: localY,
            originX: localX,
            originY: localY,
            startTime: performance.now(),
            mode: 'pending',
            moved: false
        };
    }

    _onMouseMove(e) {
        if (!this._mouseEntry) return;
        const rect = this.canvas.getBoundingClientRect();
        const localX = e.clientX - rect.left;
        const localY = e.clientY - rect.top;
        this._mouseEntry.currentX = localX;
        this._mouseEntry.currentY = localY;

        const dx = localX - this._mouseEntry.startX;
        const dy = localY - this._mouseEntry.startY;
        const drift = Math.sqrt(dx * dx + dy * dy);
        const heldMs = performance.now() - this._mouseEntry.startTime;

        if (this._mouseEntry.mode === 'pending') {
            if (drift > this.dragThreshold || heldMs > this.holdDuration) {
                this._mouseEntry.mode = 'joystick';
                this._mouseEntry.moved = true;
                this._mouseEntry.originX = localX;
                this._mouseEntry.originY = localY;
                this._mouseEntry.startX = localX;
                this._mouseEntry.startY = localY;
            }
        }
        if (this._mouseEntry.mode === 'joystick') {
            this._updateAnalog(this._mouseEntry);
        }
    }

    _onMouseUp() {
        if (!this._mouseEntry) return;
        const heldMs = performance.now() - this._mouseEntry.startTime;
        const dx = this._mouseEntry.currentX - this._mouseEntry.startX;
        const dy = this._mouseEntry.currentY - this._mouseEntry.startY;
        const drift = Math.sqrt(dx * dx + dy * dy);
        if (this._mouseEntry.mode === 'pending' && heldMs <= this.holdDuration && drift <= this.dragThreshold) {
            this._triggerTap();
        }
        this._mouseEntry = null;
        if (this.target) {
            this.target.touchInput.x = 0;
            this.target.touchInput.y = 0;
            this.target.touchInput.active = false;
        }
    }
}
