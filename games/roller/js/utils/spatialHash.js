// SpatialHashGrid - O(1) average collision queries
// Re-inserts active entities every frame for broad-phase collision filtering
class SpatialHashGrid {
    constructor(cellSize = 80) {
        this.cellSize = cellSize;
        this.invCellSize = 1 / cellSize;
        this.buckets = new Map(); // key: "cx,cy" string -> array of entities
    }

    // Compute cell coordinates from world position
    _cellKey(x, y) {
        const cx = Math.floor(x * this.invCellSize);
        const cy = Math.floor(y * this.invCellSize);
        return cx * 73856093 ^ cy * 19349663; // hash combine for integer key
    }

    clear() {
        this.buckets.clear();
    }

    // Insert entity into grid - entity must have x, y, radius, active properties
    insert(entity) {
        if (!entity.active) return;

        const minX = entity.x - entity.radius;
        const maxX = entity.x + entity.radius;
        const minY = entity.y - entity.radius;
        const maxY = entity.y + entity.radius;

        const cxMin = Math.floor(minX * this.invCellSize);
        const cxMax = Math.floor(maxX * this.invCellSize);
        const cyMin = Math.floor(minY * this.invCellSize);
        const cyMax = Math.floor(maxY * this.invCellSize);

        // Entity may span multiple cells (large entities)
        for (let cx = cxMin; cx <= cxMax; cx++) {
            for (let cy = cyMin; cy <= cyMax; cy++) {
                const key = cx * 73856093 ^ cy * 19349663;
                let bucket = this.buckets.get(key);
                if (!bucket) {
                    bucket = [];
                    this.buckets.set(key, bucket);
                }
                bucket.push(entity);
            }
        }
    }

    // Query entities near a position - checks 3x3 cell neighborhood
    query(x, y, radius, resultArray) {
        resultArray.length = 0;

        const minX = x - radius;
        const maxX = x + radius;
        const minY = y - radius;
        const maxY = y + radius;

        const cxMin = Math.floor(minX * this.invCellSize);
        const cxMax = Math.floor(maxX * this.invCellSize);
        const cyMin = Math.floor(minY * this.invCellSize);
        const cyMax = Math.floor(maxY * this.invCellSize);

        for (let cx = cxMin; cx <= cxMax; cx++) {
            for (let cy = cyMin; cy <= cyMax; cy++) {
                const key = cx * 73856093 ^ cy * 19349663;
                const bucket = this.buckets.get(key);
                if (bucket) {
                    for (let i = 0; i < bucket.length; i++) {
                        if (bucket[i].active) {
                            resultArray.push(bucket[i]);
                        }
                    }
                }
            }
        }

        return resultArray;
    }

    // Query only the exact cell and 8 neighbors (for smaller queries)
    queryLocal(x, y, resultArray) {
        resultArray.length = 0;

        const cx = Math.floor(x * this.invCellSize);
        const cy = Math.floor(y * this.invCellSize);

        for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
                const key = (cx + dx) * 73856093 ^ (cy + dy) * 19349663;
                const bucket = this.buckets.get(key);
                if (bucket) {
                    for (let i = 0; i < bucket.length; i++) {
                        if (bucket[i].active) {
                            resultArray.push(bucket[i]);
                        }
                    }
                }
            }
        }

        return resultArray;
    }
}
