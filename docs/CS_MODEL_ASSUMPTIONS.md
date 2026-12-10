# Computer Science Model & Complexity Assumptions

Every simulation in TraceLab operates deterministically in pure TypeScript with explicit tie-breaking and bounded complexity conventions:

1. **Bounded Inputs for Trace Legibility**:
   - Sorting: `5 <= n <= 20`, integers `1..99`.
   - Searching: `7 <= n <= 31`.
   - Pathfinding: fixed `8 x 10` grid (`Start=(1,1)`, `Goal=(6,8)`), non-negative edge costs (`1` normal, `5` mud, `1.4x` diagonal when enabled).
   - Recursion & DP: `2 <= n <= 7` so naive exponential trees render cleanly within `MAX_TRACE_FRAMES = 500`.
   - BST & AVL: `5 <= n <= 15` distinct keys (`3 <= n <= 15` for custom sequences); AVL height counts nodes on longest root-to-leaf path (`empty = 0`, `single node = 1`), enforcing `|height(L) - height(R)| <= 1`.
   - Cache & Paging: `2 <= capacity <= 6` frames, up to `24` page requests.

2. **Tie-Breaking & Determinism**:
   - Random permutations use a fixed-seed 32-bit Mulberry32 PRNG (`createSeededRng`) so identical parameter selections produce bit-for-bit identical traces across browser and server recomputations.
   - Grid neighbor expansion checks `[Up, Right, Down, Left]` in order (plus diagonals when enabled); A*/Dijkstra priority queues break equal `f` ties by lower `h`, then insertion sequence.
   - LFU cache breaks equal-frequency eviction ties by Least Recently Used (`lastUsedAt`).

3. **Complexity & Anomaly Verification**:
   - Belady's Anomaly detection dynamically evaluates `capacity - 1` under FIFO on the identical stream and alerts whenever `misses(capacity) > misses(capacity - 1)`.
