// Generic Object Pool - Pre-allocates objects, activate/deactivate instead of new/delete
// Eliminates GC pressure during gameplay by reusing pooled instances
class ObjectPool {
    constructor(factory, initialSize, maxSize) {
        this.factory = factory;
        this.maxSize = maxSize;
        this.pool = [];       // inactive objects
        this.active = [];     // currently in-use objects

        // Pre-allocate initial pool
        for (let i = 0; i < initialSize; i++) {
            this.pool.push(this.factory());
        }
    }

    // Get an object from the pool (or create new if needed)
    acquire() {
        let obj;
        if (this.pool.length > 0) {
            obj = this.pool.pop();
        } else if (this.active.length + this.pool.length < this.maxSize) {
            obj = this.factory();
        } else {
            return null; // Pool exhausted
        }
        obj.active = true;
        this.active.push(obj);
        return obj;
    }

    // Return object to pool
    release(obj) {
        obj.active = false;
        const idx = this.active.indexOf(obj);
        if (idx !== -1) {
            // Swap-remove for O(1) deletion from active array
            const last = this.active.pop();
            if (idx < this.active.length) {
                this.active[idx] = last;
            }
        }
        this.pool.push(obj);
    }

    // Iterate active objects with callback - avoids allocation of filtered arrays
    forEach(callback) {
        for (let i = this.active.length - 1; i >= 0; i--) {
            if (this.active[i].active) {
                callback(this.active[i], i);
            }
        }
    }

    getActiveCount() {
        return this.active.length;
    }

    clear() {
        for (let i = 0; i < this.active.length; i++) {
            this.active[i].active = false;
            this.pool.push(this.active[i]);
        }
        this.active.length = 0;
    }
}
