/* ---------- geometry kit: a subset of kit/iso-kit.mjs from github.com/Garinmckayl/anima (MIT) ---------- */
/* MIT License

Copyright (c) 2026 Natnael Getenew
Copyright (c) 2026 Ryan

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE. */
const AZIMUTH = 45, ELEVATION = 30, SHADES = 4, RADIANS = Math.PI / 180, UNIT = Math.sqrt(1.6);
function cameraOf({ scale, azimuth = AZIMUTH, elevation = ELEVATION }) {
    const a = azimuth * RADIANS;
    const e = elevation * RADIANS;
    return { sinA: Math.sin(a), cosA: Math.cos(a), sinE: Math.sin(e), cosE: Math.cos(e), k: scale * UNIT };
}
function iso([x, y, z], projection) {
    const { origin } = projection;
    const { sinA, cosA, sinE, cosE, k } = cameraOf(projection);
    return [origin[0] + (x * sinA - y * cosA) * k, origin[1] + ((x * cosA + y * sinA) * sinE - z * cosE) * k];
}
function towardViewer(projection) {
    const { sinA, cosA } = cameraOf(projection);
    return [cosA, sinA];
}
function depthOf([x, y, z], projection) {
    const { sinA, cosA, sinE, cosE } = cameraOf(projection);
    return (x * cosA + y * sinA) * cosE + z * sinE;
}
const tenth = (value) => {
    const text = (Math.round(value * 10) / 10).toFixed(1).replace(/\.0$/, "");
    return text === "-0" ? "0" : text;
};
function pathOf(points, closed = false) {
    if (!points.length)
        return "";
    return points.map(([x, y], at) => `${at ? "L" : "M"}${tenth(x)} ${tenth(y)}`).join("") + (closed ? "Z" : "");
}
const joinPaths = (paths) => paths.filter(Boolean).join("");
function roundedPlan({ x, y, w, d, r }, steps = 8) {
    const radius = Math.max(0, Math.min(r, w / 2, d / 2));
    const corners = [
        [x + w - radius, y + radius, -90],
        [x + w - radius, y + d - radius, 0],
        [x + radius, y + d - radius, 90],
        [x + radius, y + radius, 180],
    ];
    const out = [];
    for (const [cx, cy, start] of corners) {
        const count = radius > 0 ? steps : 0;
        for (let step = 0; step <= count; step++) {
            const angle = (start + (count ? (90 * step) / count : 45)) * RADIANS;
            out.push([cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)]);
        }
    }
    return out;
}
function signedArea(points) {
    let area = 0;
    for (let index = 0; index < points.length; index++) {
        const [ax, ay] = points[index];
        const [bx, by] = points[(index + 1) % points.length];
        area += ax * by - bx * ay;
    }
    return area / 2;
}
const oriented = (points) => (signedArea(points) < 0 ? [...points].reverse() : points);
function convexHull(points) {
    const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    if (sorted.length < 3)
        return sorted;
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lower = [];
    for (const point of sorted) {
        while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], point) <= 0)
            lower.pop();
        lower.push(point);
    }
    const upper = [];
    for (let index = sorted.length - 1; index >= 0; index--) {
        const point = sorted[index];
        while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], point) <= 0)
            upper.pop();
        upper.push(point);
    }
    return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}
function runsOf(flags, want) {
    const count = flags.length;
    const runs = [];
    const start = flags.findIndex((flag, index) => flag !== flags[(index + count - 1) % count]);
    if (start < 0)
        return flags[0] === want ? [Array.from({ length: count + 1 }, (_, index) => index % count)] : [];
    let run = null;
    for (let step = 0; step < count; step++) {
        const index = (start + step) % count;
        if (flags[index] === want) {
            if (!run)
                run = [index];
            run.push((index + 1) % count);
        }
        else if (run) {
            runs.push(run);
            run = null;
        }
    }
    if (run)
        runs.push(run);
    return runs;
}
function extrude(ring, z, height, projection, options = {}) {
    const convex = options.convex ?? true;
    const count = ring.length;
    const counter = signedArea(ring) > 0;
    const [vx, vy] = towardViewer(projection);
    const { sinA, cosA } = cameraOf(projection);
    const normals = ring.map(([ax, ay], index) => {
        const [bx, by] = ring[(index + 1) % count];
        const dx = bx - ax;
        const dy = by - ay;
        const length = Math.hypot(dx, dy) || 1;
        return (counter ? [dy / length, -dx / length] : [-dy / length, dx / length]);
    });
    const facing = normals.map(([nx, ny]) => nx * vx + ny * vy > 1e-9);
    const top = ring.map(([x, y]) => iso([x, y, z + height], projection));
    const bottom = ring.map(([x, y]) => iso([x, y, z], projection));
    const outline = [];
    const crease = [];
    for (const run of runsOf(facing, false))
        outline.push(pathOf(run.map((index) => top[index])));
    for (const run of runsOf(facing, true)) {
        crease.push(pathOf(run.map((index) => top[index])));
        if (height > 0)
            outline.push(pathOf(run.map((index) => bottom[index])));
    }
    if (height > 0) {
        for (let index = 0; index < count; index++) {
            if (facing[(index + count - 1) % count] !== facing[index])
                outline.push(pathOf([top[index], bottom[index]]));
        }
    }
    let fill;
    if (convex) {
        fill = pathOf(convexHull([...top, ...bottom]), true);
    }
    else {
        const parts = [pathOf(oriented(top), true), pathOf(oriented(bottom), true)];
        for (let index = 0; index < count; index++) {
            if (!facing[index])
                continue;
            const next = (index + 1) % count;
            parts.push(pathOf(oriented([top[index], top[next], bottom[next], bottom[index]]), true));
        }
        fill = parts.join("");
    }
    const buckets = Array.from({ length: SHADES }, () => []);
    if (height > 0) {
        const [lx, ly] = [-sinA, cosA];
        for (let index = 0; index < count; index++) {
            if (!facing[index])
                continue;
            const [nx, ny] = normals[index];
            const lit = (nx * lx + ny * ly + 1) / 2;
            const shade = Math.min(SHADES - 1, Math.max(0, Math.floor(lit * SHADES)));
            const next = (index + 1) % count;
            buckets[shade].push(pathOf(oriented([top[index], top[next], bottom[next], bottom[index]]), true));
        }
    }
    let bevel;
    if (options.bevel && options.bevel > 0) {
        const by = options.bevel;
        const inset = ring.map(([x, y], index) => {
            const [ax, ay] = normals[(index + count - 1) % count];
            const [bx, by2] = normals[index];
            const mx = ax + bx;
            const my = ay + by2;
            const length = Math.hypot(mx, my) || 1;
            return [x - (mx / length) * by, y - (my / length) * by];
        });
        const insetTop = inset.map(([x, y]) => iso([x, y, z + height], projection));
        bevel = runsOf(facing, true)
            .map((run) => pathOf([top[run[0]], ...run.slice(1, -1).map((index) => insetTop[index]), top[run[run.length - 1]]]))
            .join("");
    }
    return {
        fill,
        outline: outline.join(""),
        crease: crease.join(""),
        top: pathOf(oriented(top), true),
        shades: buckets.map((paths) => paths.join("")),
        bevel,
    };
}
const ringOf = (plan, steps = 8) => roundedPlan(plan, steps);
function slabOf(plan, z, height, projection, steps = 8, bevel = 0) {
    return extrude(ringOf(plan, steps), z, height, projection, { convex: true, bevel });
}
function circleRing(cx, cy, radius, steps = 40) {
    return Array.from({ length: steps }, (_, step) => {
        const angle = (step / steps) * Math.PI * 2;
        return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
    });
}
function cylinder(cx, cy, radius, z, height, projection, steps = 32, bevel = 0) {
    return extrude(circleRing(cx, cy, radius, steps), z, height, projection, { convex: true, bevel });
}
const DATA={"drank":{"tokens":["The","boy","drank","the","water","because","he","was"],"ids":[464,2933,24070,262,1660,780,339,373],"answer":"thirsty","top":[["thirsty",0.6197],["hungry",0.0609],["afraid",0.0304],["sick",0.0229],["scared",0.0162],["too",0.0132],["drunk",0.0114],["tired",0.0082]],"lens":[["helicop",0.98,0],["not",0.059,0],["not",0.132,0],["not",0.188,0.0001],["not",0.284,0.0001],["not",0.372,0.0001],["not",0.517,0.0002],["not",0.451,0.0003],["not",0.529,0.0002],["not",0.616,0.0002],["not",0.526,0.0002],["not",0.266,0.0014],["not",0.295,0.0009],["not",0.213,0.0044],["not",0.216,0.0153],["afraid",0.249,0.0385],["afraid",0.503,0.1179],["afraid",0.614,0.1602],["thirsty",0.515,0.5152],["afraid",0.353,0.3512],["thirsty",0.864,0.8637],["thirsty",0.912,0.9124],["thirsty",0.861,0.8606],["thirsty",0.755,0.7546],["thirsty",0.62,0.6197]],"h5_9":[[1,0,0,0,0,0,0,0],[0.956,0.044,0,0,0,0,0,0],[0.564,0.384,0.052,0,0,0,0,0],[0.691,0.197,0.014,0.098,0,0,0,0],[0.755,0.062,0.024,0.11,0.049,0,0,0],[0.705,0.086,0.021,0.142,0.026,0.021,0,0],[0.054,0.927,0.002,0.004,0,0.007,0.007,0],[0.7,0.143,0.013,0.045,0.03,0.013,0.023,0.034]],"h17_11":[[1,0,0,0,0,0,0,0],[0.964,0.036,0,0,0,0,0,0],[0.783,0.032,0.185,0,0,0,0,0],[0.592,0.048,0.269,0.091,0,0,0,0],[0.803,0.006,0.053,0.09,0.049,0,0,0],[0.32,0.042,0.037,0.052,0.502,0.047,0,0],[0.188,0.014,0.024,0.029,0.403,0.309,0.033,0],[0.062,0.011,0.053,0.045,0.677,0.122,0.012,0.017]],"mean":[[1,0,0,0,0,0,0,0],[0.925,0.075,0,0,0,0,0,0],[0.829,0.093,0.078,0,0,0,0,0],[0.739,0.057,0.129,0.074,0,0,0,0],[0.714,0.04,0.098,0.088,0.061,0,0,0],[0.683,0.05,0.069,0.056,0.07,0.074,0,0],[0.646,0.046,0.06,0.037,0.041,0.116,0.055,0],[0.631,0.035,0.048,0.032,0.042,0.09,0.072,0.049]],"qk":[[0.6,-0.04,-0.43,-0.65,-0.5,-0.66,-0.58,-0.74],[1.07,-2.02,-4.7,-1.78,-4.64,-2.14,-2.87,-3.2],[-0.22,-0.61,-2.61,-2.51,-2.72,-2.62,-2.57,-2.43],[0.05,-1.21,-3.82,-1.91,-2.81,-3.39,-2.27,-2.47],[0,-2.5,-3.43,-1.92,-2.74,-4.23,-4.76,-2.26],[-0.32,-2.43,-3.81,-1.92,-3.63,-3.84,-3.02,-2.36],[-0.78,2.07,-4.19,-3.49,-5.71,-2.88,-2.79,-3.04],[-0.42,-2,-4.39,-3.16,-3.58,-4.41,-3.82,-3.45]],"emb":[[-0.22,0.03,0.14,0.05,0,-0.2,0.15,0.14,0.26,-0.08,-0.12,0.01],[-0.2,-0.14,0.11,-0.05,-0.02,-0.07,0.12,0.11,0.02,-0.02,-0.01,0.09],[-0.19,-0.01,0.08,0,0.01,-0.03,0.13,0.05,0.05,-0.07,-0.05,0.08],[-0.15,-0.02,0.05,0.01,0.01,-0.03,0.08,0.08,0.03,-0.08,-0.08,0.01],[-0.11,-0.03,0.09,0.01,0.01,-0.06,0.14,0.1,0.08,0,-0.06,0],[-0.14,-0.02,0.16,-0.01,0.03,-0.01,0.07,0.09,0.05,0,-0.05,0.03],[-0.15,0.01,0.12,0,-0.06,-0.03,0.08,0.14,0.04,-0.03,-0.1,-0.01],[-0.17,-0.1,0.05,-0.01,0.03,-0.02,0.08,0.06,0.03,0.01,-0.12,0.01]],"heads5":[[[100,0,0,0,0,0,0,0],[91,9,0,0,0,0,0,0],[96,1,3,0,0,0,0,0],[94,2,3,1,0,0,0,0],[66,1,10,5,17,0,0,0],[76,7,8,2,5,1,0,0],[44,47,3,2,2,1,1,0],[68,19,4,2,2,1,3,1]],[[100,0,0,0,0,0,0,0],[96,4,0,0,0,0,0,0],[78,10,12,0,0,0,0,0],[34,2,9,55,0,0,0,0],[71,5,5,8,11,0,0,0],[23,1,14,7,35,19,0,0],[46,1,10,3,2,18,19,0],[42,0,22,2,3,11,3,17]],[[100,0,0,0,0,0,0,0],[96,4,0,0,0,0,0,0],[76,10,14,0,0,0,0,0],[22,1,67,10,0,0,0,0],[23,5,66,4,3,0,0,0],[54,2,24,7,6,7,0,0],[53,1,18,2,1,9,16,0],[54,2,6,1,1,7,8,20]],[[100,0,0,0,0,0,0,0],[100,0,0,0,0,0,0,0],[96,1,3,0,0,0,0,0],[8,0,91,1,0,0,0,0],[3,0,93,1,3,0,0,0],[39,0,18,20,4,18,0,0],[12,0,1,0,0,77,9,0],[13,0,0,0,0,67,10,9]],[[100,0,0,0,0,0,0,0],[97,3,0,0,0,0,0,0],[67,4,29,0,0,0,0,0],[45,0,31,23,0,0,0,0],[31,0,23,23,23,0,0,0],[36,0,6,24,2,31,0,0],[32,0,1,5,0,50,11,0],[35,0,1,5,0,35,15,10]],[[100,0,0,0,0,0,0,0],[98,2,0,0,0,0,0,0],[95,3,1,0,0,0,0,0],[74,5,10,10,0,0,0,0],[70,3,8,17,2,0,0,0],[71,4,4,9,2,10,0,0],[60,2,6,13,12,6,1,0],[46,3,4,5,1,27,6,7]],[[100,0,0,0,0,0,0,0],[95,5,0,0,0,0,0,0],[94,0,6,0,0,0,0,0],[100,0,0,0,0,0,0,0],[67,0,0,0,33,0,0,0],[92,0,0,0,0,8,0,0],[94,1,0,0,0,1,4,0],[95,0,0,0,0,0,0,4]],[[100,0,0,0,0,0,0,0],[99,1,0,0,0,0,0,0],[89,7,4,0,0,0,0,0],[53,5,26,16,0,0,0,0],[21,1,67,7,5,0,0,0],[64,2,1,14,1,19,0,0],[22,1,0,3,0,68,6,0],[19,1,0,2,0,70,5,2]],[[100,0,0,0,0,0,0,0],[96,4,0,0,0,0,0,0],[56,38,5,0,0,0,0,0],[69,20,1,10,0,0,0,0],[76,6,2,11,5,0,0,0],[70,9,2,14,3,2,0,0],[5,93,0,0,0,1,1,0],[70,14,1,4,3,1,2,3]],[[100,0,0,0,0,0,0,0],[87,13,0,0,0,0,0,0],[87,9,5,0,0,0,0,0],[70,12,12,6,0,0,0,0],[82,4,2,6,6,0,0,0],[55,8,8,10,6,13,0,0],[62,7,7,12,3,6,4,0],[43,9,7,16,7,12,3,2]],[[100,0,0,0,0,0,0,0],[99,1,0,0,0,0,0,0],[68,13,18,0,0,0,0,0],[48,3,10,39,0,0,0,0],[41,2,12,35,9,0,0,0],[71,4,8,5,4,8,0,0],[56,3,1,1,0,7,32,0],[30,2,1,1,0,2,40,24]],[[100,0,0,0,0,0,0,0],[96,4,0,0,0,0,0,0],[75,19,7,0,0,0,0,0],[48,14,24,14,0,0,0,0],[42,4,9,40,6,0,0,0],[40,4,12,32,4,6,0,0],[34,8,12,13,3,9,20,0],[20,1,3,9,3,13,44,6]],[[100,0,0,0,0,0,0,0],[73,27,0,0,0,0,0,0],[28,67,5,0,0,0,0,0],[30,45,6,19,0,0,0,0],[51,8,4,22,16,0,0,0],[19,10,10,17,39,5,0,0],[34,14,3,7,9,10,23,0],[12,0,1,1,1,3,76,7]],[[100,0,0,0,0,0,0,0],[99,1,0,0,0,0,0,0],[0,100,0,0,0,0,0,0],[0,0,100,0,0,0,0,0],[0,0,0,100,0,0,0,0],[0,0,0,0,100,0,0,0],[0,0,0,0,0,99,1,0],[0,0,0,0,0,0,100,0]],[[100,0,0,0,0,0,0,0],[92,8,0,0,0,0,0,0],[63,29,8,0,0,0,0,0],[67,13,10,10,0,0,0,0],[69,5,7,15,5,0,0,0],[35,7,29,18,6,6,0,0],[37,9,27,8,1,11,7,0],[26,15,29,6,1,9,5,9]],[[100,0,0,0,0,0,0,0],[98,2,0,0,0,0,0,0],[91,2,7,0,0,0,0,0],[89,2,2,6,0,0,0,0],[73,1,8,8,10,0,0,0],[84,1,2,6,3,5,0,0],[74,2,1,5,1,8,9,0],[68,2,1,4,2,8,11,5]]],"ffn":[[15,0],[30,0],[33,0],[45,2],[60,0],[66,0],[75,0],[80,1],[85,2],[91,1],[114,0],[140,0],[142,0],[159,2],[160,0],[168,5],[170,0],[189,1],[194,1],[195,0],[197,0],[209,1],[216,0],[221,0],[222,1],[226,0],[235,0],[237,0],[240,1],[246,2],[253,0],[256,0],[261,0],[270,1],[279,0],[287,3],[294,1],[306,0],[310,1],[317,1],[342,1],[346,0],[390,0],[395,1],[396,0],[397,2],[421,1],[443,0],[457,0],[458,0],[472,0],[478,0],[501,1],[537,1],[564,0],[580,1],[582,0],[590,0],[597,0],[610,0],[628,0],[643,0],[658,0],[672,0],[694,0],[719,1],[726,1],[729,0],[750,0],[751,0],[756,0],[758,1],[785,2],[798,0],[809,0],[823,2],[843,0],[864,0],[866,0],[868,0],[872,0],[885,2],[888,0],[903,0],[915,1],[917,0],[924,0],[929,0],[932,0],[939,0],[962,0],[965,0],[968,1],[974,0],[978,0],[981,1],[1003,1],[1011,0],[1023,0],[1031,2],[1037,2],[1058,1],[1081,1],[1085,0],[1087,1],[1106,0],[1108,0],[1114,1],[1135,2],[1139,1],[1140,0],[1151,1],[1156,0],[1157,0],[1179,0],[1193,0],[1196,0],[1202,1],[1207,0],[1210,0],[1213,0],[1215,1],[1222,1],[1233,0],[1242,3],[1266,0],[1272,2],[1273,0],[1279,1],[1280,0],[1281,0],[1287,0],[1298,1],[1304,0],[1306,0],[1308,2],[1315,1],[1326,0],[1335,0],[1340,0],[1350,4],[1352,1],[1366,0],[1369,0],[1382,0],[1416,3],[1442,0],[1464,1],[1465,0],[1466,1],[1472,1],[1487,1],[1496,0],[1522,0],[1525,0],[1528,0],[1537,0],[1541,2],[1545,1],[1550,0],[1553,0],[1555,0],[1566,0],[1570,1],[1573,1],[1579,2],[1586,0],[1593,0],[1600,1],[1608,2],[1614,0],[1617,2],[1629,1],[1630,1],[1632,2],[1646,1],[1657,2],[1660,0],[1662,0],[1665,0],[1669,0],[1676,0],[1690,1],[1711,0],[1712,0],[1721,1],[1729,2],[1732,1],[1734,0],[1735,0],[1747,1],[1757,1],[1761,1],[1786,1],[1794,0],[1808,0],[1821,0],[1840,0],[1855,1],[1861,0],[1865,0],[1904,0],[1919,0],[1938,1],[1944,0],[1950,0],[1965,0],[1973,0],[1987,0],[1988,3],[2000,0],[2003,1],[2011,1],[2026,2],[2029,0],[2033,0],[2062,0],[2066,0],[2067,1],[2080,1],[2099,1],[2102,0],[2132,0],[2133,2],[2138,0],[2140,2],[2142,0],[2150,3],[2180,1],[2191,0],[2204,0],[2223,1],[2247,1],[2265,0],[2267,0],[2271,0],[2272,1],[2319,1],[2323,0],[2339,0],[2341,1],[2344,2],[2353,0],[2354,0],[2361,3],[2363,0],[2364,0],[2381,0],[2382,2],[2391,0],[2447,2],[2459,0],[2488,0],[2494,0],[2509,0],[2526,0],[2553,1],[2554,2],[2555,0],[2567,0],[2574,0],[2615,0],[2621,1],[2630,1],[2637,0],[2643,0],[2651,0],[2659,1],[2693,0],[2701,2],[2703,1],[2719,0],[2729,0],[2754,1],[2758,0],[2760,2],[2763,1],[2766,0],[2779,0],[2784,2],[2785,0],[2795,0],[2815,0],[2816,0],[2820,8],[2823,1],[2833,1],[2836,1],[2844,0],[2859,1],[2860,1],[2877,3],[2894,1],[2897,0],[2898,0],[2899,0],[2921,0],[2922,3],[2925,0],[2935,2],[2943,1],[2944,1],[2947,1],[2951,0],[2959,9],[2962,1],[2965,1],[2970,3],[2996,0],[3012,0],[3015,2],[3031,0],[3037,1],[3050,0],[3053,0],[3080,1],[3083,1],[3089,1],[3102,0],[3119,1],[3124,0],[3126,3],[3127,0],[3149,0],[3150,0],[3158,2],[3163,0],[3165,0],[3174,1],[3192,1],[3193,0],[3209,0],[3212,0],[3213,0],[3236,0],[3244,0],[3250,0],[3256,0],[3289,1],[3316,1],[3324,0],[3330,0],[3351,0],[3353,0],[3381,2],[3383,1],[3386,1],[3387,0],[3406,0],[3407,0],[3408,1],[3413,1],[3416,1],[3417,0],[3420,0],[3447,0],[3452,1],[3465,0],[3469,0],[3471,1],[3518,3],[3534,1],[3563,0],[3595,2],[3598,0],[3610,0],[3630,0],[3634,1],[3660,1],[3663,0],[3687,2],[3699,0],[3707,2],[3710,1],[3713,1],[3728,1],[3735,1],[3749,2],[3766,0],[3782,2],[3787,2],[3788,0],[3816,1],[3822,0],[3824,0],[3833,2],[3834,0],[3837,0],[3838,0],[3845,4],[3847,1],[3854,1],[3866,0],[3873,1],[3877,0],[3891,0],[3897,1],[3906,0],[3931,1],[3939,0],[3957,0],[3959,0],[3980,0],[3981,1],[4007,1],[4011,0],[4022,0],[4023,0],[4035,0],[4039,4],[4044,2],[4049,0],[4081,0],[4090,1],[4091,0]]},"ate":{"tokens":["The","boy","ate","the","rice","because","he","was"],"ids":[464,2933,15063,262,11464,780,339,373],"answer":"hungry","top":[["hungry",0.766],["starving",0.0297],["afraid",0.0165],["thirsty",0.0157],["tired",0.009],["sick",0.008],["too",0.0075],["scared",0.0072]],"lens":[["helicop",0.98,0],["not",0.058,0],["not",0.132,0.0001],["not",0.2,0],["not",0.289,0.0001],["not",0.4,0.0004],["not",0.5,0.0006],["not",0.429,0.002],["not",0.483,0.0011],["not",0.572,0.0015],["not",0.463,0.0015],["not",0.223,0.0058],["not",0.245,0.0022],["not",0.17,0.0194],["not",0.14,0.0676],["afraid",0.225,0.0692],["afraid",0.43,0.1516],["afraid",0.48,0.3579],["hungry",0.775,0.7751],["hungry",0.728,0.7284],["hungry",0.981,0.9812],["hungry",0.992,0.9921],["hungry",0.98,0.9798],["hungry",0.901,0.9013],["hungry",0.766,0.766]],"h5_9":[[1,0,0,0,0,0,0,0],[0.956,0.044,0,0,0,0,0,0],[0.582,0.359,0.059,0,0,0,0,0],[0.681,0.211,0.02,0.088,0,0,0,0],[0.715,0.093,0.033,0.085,0.073,0,0,0],[0.646,0.068,0.048,0.138,0.076,0.024,0,0],[0.051,0.922,0.001,0.004,0.003,0.01,0.01,0],[0.671,0.137,0.015,0.039,0.062,0.016,0.024,0.036]],"h17_11":[[1,0,0,0,0,0,0,0],[0.964,0.036,0,0,0,0,0,0],[0.814,0.034,0.152,0,0,0,0,0],[0.729,0.063,0.162,0.046,0,0,0,0],[0.732,0.009,0.103,0.139,0.017,0,0,0],[0.62,0.062,0.038,0.067,0.171,0.042,0,0],[0.358,0.024,0.025,0.032,0.22,0.317,0.024,0],[0.177,0.043,0.065,0.055,0.404,0.202,0.019,0.035]],"mean":[[1,0,0,0,0,0,0,0],[0.925,0.075,0,0,0,0,0,0],[0.819,0.098,0.083,0,0,0,0,0],[0.733,0.064,0.126,0.078,0,0,0,0],[0.708,0.038,0.091,0.099,0.064,0,0,0],[0.673,0.05,0.068,0.061,0.072,0.076,0,0],[0.645,0.046,0.059,0.04,0.038,0.116,0.055,0],[0.632,0.036,0.047,0.033,0.037,0.09,0.073,0.05]],"qk":[[0.6,-0.04,-0.47,-0.66,-0.55,-0.66,-0.59,-0.75],[1.07,-2.02,-3.49,-1.54,-3.1,-2.09,-2.83,-3.16],[-0.42,-0.9,-2.71,-2.8,-2.45,-2.56,-2.96,-2.15],[0.01,-1.16,-3.51,-2.03,-2.48,-3.25,-2.19,-2.59],[-0.02,-2.05,-3.08,-2.15,-2.29,-2.79,-3.41,-2.34],[-0.46,-2.71,-3.05,-2,-2.6,-3.75,-3.1,-2.41],[-0.85,2.05,-4.57,-3.42,-3.72,-2.51,-2.5,-2.8],[-0.49,-2.08,-4.29,-3.33,-2.88,-4.25,-3.84,-3.41]],"emb":[[-0.22,0.03,0.14,0.05,0,-0.2,0.15,0.14,0.26,-0.08,-0.12,0.01],[-0.2,-0.14,0.11,-0.05,-0.02,-0.07,0.12,0.11,0.02,-0.02,-0.01,0.09],[-0.2,-0.05,0.03,0.05,0,-0.01,0.13,0.03,0.04,0.01,-0.02,0.18],[-0.15,-0.02,0.05,0.01,0.01,-0.03,0.08,0.08,0.03,-0.08,-0.08,0.01],[-0.14,-0.15,0.01,-0.03,-0.04,-0.07,0.06,0.04,0.25,-0.05,-0.07,0.07],[-0.14,-0.02,0.16,-0.01,0.03,-0.01,0.07,0.09,0.05,0,-0.05,0.03],[-0.15,0.01,0.12,0,-0.06,-0.03,0.08,0.14,0.04,-0.03,-0.1,-0.01],[-0.17,-0.1,0.05,-0.01,0.03,-0.02,0.08,0.06,0.03,0.01,-0.12,0.01]],"heads5":[[[100,0,0,0,0,0,0,0],[91,9,0,0,0,0,0,0],[89,2,9,0,0,0,0,0],[90,2,7,1,0,0,0,0],[83,1,11,2,2,0,0,0],[63,5,11,2,16,2,0,0],[44,50,2,2,0,1,1,0],[67,17,7,2,2,1,3,1]],[[100,0,0,0,0,0,0,0],[96,4,0,0,0,0,0,0],[61,9,30,0,0,0,0,0],[35,2,17,46,0,0,0,0],[65,10,14,4,8,0,0,0],[28,2,14,10,14,32,0,0],[45,1,8,3,4,20,19,0],[39,0,18,2,5,14,4,18]],[[100,0,0,0,0,0,0,0],[96,4,0,0,0,0,0,0],[66,19,15,0,0,0,0,0],[24,1,66,9,0,0,0,0],[74,6,10,3,7,0,0,0],[58,1,14,10,5,11,0,0],[57,1,7,2,1,13,19,0],[56,2,4,1,1,9,8,20]],[[100,0,0,0,0,0,0,0],[100,0,0,0,0,0,0,0],[95,1,4,0,0,0,0,0],[23,0,75,2,0,0,0,0],[11,0,85,3,1,0,0,0],[35,0,12,21,12,18,0,0],[12,0,0,0,0,80,8,0],[11,0,0,0,0,71,8,8]],[[100,0,0,0,0,0,0,0],[97,3,0,0,0,0,0,0],[65,4,31,0,0,0,0,0],[45,0,34,22,0,0,0,0],[28,1,15,23,33,0,0,0],[36,0,5,19,2,38,0,0],[30,0,1,6,0,51,11,0],[29,0,1,4,0,40,15,10]],[[100,0,0,0,0,0,0,0],[98,2,0,0,0,0,0,0],[95,3,1,0,0,0,0,0],[76,7,8,10,0,0,0,0],[62,7,6,23,1,0,0,0],[73,4,3,9,2,10,0,0],[55,2,3,11,24,5,1,0],[42,3,4,4,2,31,6,7]],[[100,0,0,0,0,0,0,0],[95,5,0,0,0,0,0,0],[91,0,9,0,0,0,0,0],[100,0,0,0,0,0,0,0],[89,0,0,0,11,0,0,0],[89,0,0,0,0,10,0,0],[94,1,0,0,0,1,5,0],[95,0,0,0,0,0,0,5]],[[100,0,0,0,0,0,0,0],[99,1,0,0,0,0,0,0],[89,8,3,0,0,0,0,0],[47,5,34,14,0,0,0,0],[58,2,19,19,2,0,0,0],[60,2,1,17,1,19,0,0],[22,1,0,3,0,68,6,0],[19,1,0,2,0,70,5,2]],[[100,0,0,0,0,0,0,0],[96,4,0,0,0,0,0,0],[58,36,6,0,0,0,0,0],[68,21,2,9,0,0,0,0],[72,9,3,8,7,0,0,0],[65,7,5,14,8,2,0,0],[5,92,0,0,0,1,1,0],[67,14,2,4,6,2,2,4]],[[100,0,0,0,0,0,0,0],[87,13,0,0,0,0,0,0],[85,10,5,0,0,0,0,0],[70,11,14,6,0,0,0,0],[72,2,9,14,2,0,0,0],[53,5,13,10,3,16,0,0],[61,5,10,11,3,7,4,0],[47,8,10,11,6,12,3,2]],[[100,0,0,0,0,0,0,0],[99,1,0,0,0,0,0,0],[71,15,15,0,0,0,0,0],[47,3,9,41,0,0,0,0],[57,4,8,27,4,0,0,0],[60,5,11,5,7,13,0,0],[54,4,2,2,1,10,29,0],[31,2,1,1,0,2,38,24]],[[100,0,0,0,0,0,0,0],[96,4,0,0,0,0,0,0],[75,21,5,0,0,0,0,0],[52,16,21,11,0,0,0,0],[39,4,7,45,6,0,0,0],[36,3,9,35,9,8,0,0],[33,7,7,16,6,10,20,0],[17,1,2,8,5,15,46,6]],[[100,0,0,0,0,0,0,0],[73,27,0,0,0,0,0,0],[23,71,6,0,0,0,0,0],[29,49,10,12,0,0,0,0],[39,17,8,14,22,0,0,0],[18,6,9,14,45,7,0,0],[34,12,2,7,11,12,23,0],[10,0,0,0,4,4,75,6]],[[100,0,0,0,0,0,0,0],[99,1,0,0,0,0,0,0],[0,100,0,0,0,0,0,0],[0,0,100,0,0,0,0,0],[0,0,0,100,0,0,0,0],[0,0,0,0,100,0,0,0],[0,0,0,0,0,99,1,0],[0,0,0,0,0,0,100,0]],[[100,0,0,0,0,0,0,0],[92,8,0,0,0,0,0,0],[64,22,14,0,0,0,0,0],[68,12,10,10,0,0,0,0],[73,7,7,12,1,0,0,0],[36,7,31,18,3,5,0,0],[50,11,11,8,1,12,8,0],[35,21,11,5,1,11,6,10]],[[100,0,0,0,0,0,0,0],[98,2,0,0,0,0,0,0],[92,3,4,0,0,0,0,0],[89,2,2,7,0,0,0,0],[82,2,4,10,3,0,0,0],[83,1,2,5,3,6,0,0],[74,2,2,4,1,9,8,0],[68,2,1,4,1,9,11,5]]],"ffn":[[21,0],[30,0],[33,0],[45,1],[60,0],[66,1],[70,0],[75,1],[77,0],[80,0],[85,2],[91,0],[108,0],[111,0],[114,0],[134,0],[142,0],[158,0],[159,3],[168,5],[189,1],[194,1],[197,0],[209,1],[215,0],[216,0],[222,1],[226,0],[232,0],[237,0],[240,1],[246,2],[253,0],[256,0],[270,0],[279,0],[287,3],[289,0],[294,2],[306,1],[310,1],[317,0],[342,2],[346,0],[390,0],[395,1],[397,1],[421,1],[443,0],[454,0],[456,0],[457,1],[458,0],[467,0],[472,1],[479,0],[501,1],[537,1],[564,0],[580,1],[582,1],[590,0],[597,0],[600,0],[606,1],[610,0],[635,0],[642,0],[643,1],[672,2],[677,0],[694,0],[719,0],[726,0],[733,0],[751,0],[758,1],[785,1],[798,2],[809,0],[823,1],[843,0],[864,0],[866,1],[868,0],[872,0],[880,0],[885,1],[888,1],[903,2],[915,1],[960,0],[962,1],[968,0],[981,1],[1003,2],[1011,0],[1012,0],[1023,0],[1031,2],[1037,3],[1042,1],[1058,1],[1081,0],[1085,1],[1086,0],[1087,2],[1089,0],[1108,0],[1114,0],[1119,0],[1135,1],[1139,1],[1140,0],[1141,0],[1151,2],[1156,0],[1157,0],[1179,1],[1196,0],[1200,1],[1202,2],[1204,0],[1207,0],[1210,0],[1213,0],[1215,3],[1222,1],[1231,0],[1233,0],[1242,4],[1266,0],[1272,2],[1275,1],[1279,2],[1280,1],[1281,0],[1287,0],[1291,0],[1298,1],[1302,0],[1308,2],[1315,0],[1335,0],[1341,0],[1350,4],[1351,0],[1352,2],[1366,0],[1369,1],[1382,1],[1399,0],[1416,3],[1449,0],[1464,0],[1465,0],[1466,1],[1472,1],[1487,1],[1496,0],[1504,0],[1522,1],[1525,0],[1528,0],[1537,1],[1541,1],[1545,0],[1550,1],[1564,0],[1566,0],[1569,0],[1570,1],[1573,0],[1579,2],[1583,0],[1600,0],[1608,1],[1614,0],[1617,2],[1628,0],[1629,1],[1630,0],[1632,2],[1646,1],[1652,0],[1657,2],[1660,0],[1665,0],[1666,0],[1690,2],[1692,1],[1711,0],[1720,0],[1721,2],[1729,2],[1732,2],[1735,0],[1757,2],[1761,0],[1786,0],[1821,1],[1849,1],[1855,2],[1863,0],[1865,0],[1919,0],[1938,3],[1944,0],[1950,0],[1960,0],[1965,0],[1973,1],[1987,0],[1988,1],[2000,0],[2003,1],[2011,0],[2018,0],[2025,1],[2026,3],[2029,0],[2055,0],[2067,2],[2071,0],[2074,0],[2077,1],[2080,0],[2093,0],[2099,2],[2102,0],[2133,2],[2140,2],[2142,1],[2148,0],[2150,2],[2180,0],[2181,0],[2191,0],[2204,0],[2214,0],[2218,0],[2223,1],[2226,0],[2234,0],[2236,0],[2246,0],[2247,1],[2263,0],[2265,0],[2268,0],[2271,1],[2272,1],[2298,0],[2319,1],[2323,0],[2339,1],[2341,1],[2344,2],[2353,0],[2354,0],[2361,3],[2364,0],[2381,0],[2382,3],[2391,1],[2405,0],[2447,2],[2448,0],[2459,2],[2486,1],[2488,0],[2509,0],[2520,0],[2526,0],[2544,0],[2545,0],[2553,2],[2554,1],[2615,0],[2621,2],[2630,1],[2637,1],[2651,0],[2689,0],[2693,2],[2701,1],[2703,1],[2723,0],[2754,1],[2758,0],[2760,2],[2763,2],[2779,0],[2780,0],[2784,3],[2785,0],[2816,0],[2820,8],[2823,1],[2833,1],[2836,1],[2844,0],[2859,1],[2860,0],[2877,1],[2894,1],[2896,0],[2899,1],[2902,0],[2921,0],[2922,3],[2925,0],[2935,1],[2943,0],[2944,1],[2947,0],[2951,0],[2959,9],[2962,0],[2965,1],[2970,1],[3012,0],[3015,3],[3031,1],[3037,1],[3041,0],[3050,1],[3053,1],[3078,0],[3080,1],[3083,1],[3089,0],[3119,1],[3124,0],[3126,3],[3140,0],[3149,0],[3150,0],[3158,2],[3165,0],[3171,0],[3174,0],[3192,0],[3193,0],[3197,0],[3209,1],[3210,0],[3212,1],[3213,0],[3221,0],[3229,0],[3236,0],[3240,0],[3244,0],[3250,0],[3256,0],[3279,0],[3289,0],[3294,0],[3316,1],[3324,1],[3327,0],[3330,0],[3341,0],[3347,1],[3351,1],[3381,2],[3383,1],[3386,0],[3387,0],[3407,1],[3408,1],[3413,0],[3416,1],[3417,0],[3420,0],[3440,1],[3447,0],[3452,0],[3465,0],[3469,1],[3471,1],[3518,2],[3534,0],[3563,0],[3568,0],[3595,2],[3598,0],[3610,0],[3611,0],[3614,0],[3630,0],[3634,1],[3660,1],[3663,1],[3687,2],[3690,1],[3691,1],[3699,0],[3707,1],[3710,1],[3713,1],[3720,0],[3735,1],[3749,3],[3766,0],[3777,0],[3782,2],[3787,1],[3806,0],[3810,0],[3812,1],[3816,0],[3820,0],[3833,3],[3834,0],[3845,2],[3847,0],[3854,0],[3856,0],[3866,0],[3873,1],[3877,2],[3888,0],[3891,1],[3897,3],[3906,1],[3931,1],[3939,1],[3959,0],[3961,0],[3974,0],[3980,0],[3981,1],[4007,1],[4011,1],[4023,0],[4026,0],[4029,0],[4039,4],[4044,2],[4064,0],[4081,0],[4090,1],[4091,0],[4092,1],[4093,0]]},"pos":[[-0.39,-0.4,0.52,-0.22,-0.12,0.26,0.31,0.24,0.21,-0.24,-0.29,-0.05],[-0.45,0.43,0.61,0.22,-0.16,-0.31,0.34,0.12,-0.19,-0.12,-0.24,-0.3],[-0.14,-0.04,0.39,0.31,0.22,-0.02,0.35,0.02,-0.09,-0.04,0.07,-0.27],[0.02,0.06,0.25,0.27,0.29,0.02,0.27,-0.04,-0.02,0.02,-0.02,-0.21],[0.12,0.14,0.16,0.27,0.29,0.04,0.19,-0.07,0.02,0.05,-0.08,-0.14],[0.18,0.21,0.1,0.28,0.25,0.05,0.1,-0.08,0.05,0.07,-0.14,-0.09],[0.21,0.26,0.06,0.3,0.19,0.05,0.03,-0.1,0.07,0.09,-0.18,-0.04],[0.22,0.26,0.02,0.3,0.12,0.06,-0.04,-0.11,0.08,0.1,-0.18,-0.02]],"swap":{"text":"The water drank the boy because he was","thirsty":0.0765,"top":["a",0.089]},"neuron":["scared","upset","frightened","tired","excited"],"model":"GPT-2 medium (OpenAI, 2019)"};
{
const $=i=>document.getElementById(i), cv=$('c'), fig=$('fig'), ctx=cv.getContext('2d');
const still=matchMedia('(prefers-reduced-motion: reduce)');
/* camera: one isometric view for the whole machine. x runs along the bench, y towards the viewer, z up */
const P={origin:[0,0],scale:1/Math.sqrt(1.6),azimuth:58,elevation:26};
const X=iso([1,0,0],P),Y=iso([0,1,0],P),Zy=iso([0,0,1],P)[1];
const pr=(x,y,z)=>[x*X[0]+y*Y[0],x*X[1]+y*Y[1]+z*Zy];
const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x, mix=(a,b,t)=>a+(b-a)*t;
const sm=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
const pct=v=>v>0&&v<.005?'<1%':Math.round(v*100)+'%';

/* materials: top, front, side, edge */
const TH={
light:{bg:'#e9eaec',edge:'rgba(20,21,23,.62)',faint:'rgba(20,21,23,.2)',shadow:'rgba(20,21,23,.05)',ink:'#141517',soft:'#4b4f56',
 deck:['#f6f7f8','#d3d6db','#b7bbc2'],steel:['#ffffff','#e2e5e9','#c0c4cb'],dark:['#43474d','#1f2124','#0f1012'],glass:'rgba(255,255,255,.35)',
 pin:['#ffffff','#c9cdd3','#9aa0a9'],acc:['#ff8a55','#ff4f00','#c53d00'],key:['#6f97ff','#1f56e0','#143da6'],val:['#46c998','#0f8f61','#0a6544'],
 word:'#ffffff',onacc:'#141517',win:'#1f2124',wintext:'#ffffff',keyt:'#1f56e0',valt:'#0b7a52',panel:'#24262a',cell:'#3a3d43',accT:'#b93600'},
dark:{bg:'#141517',edge:'rgba(236,238,241,.42)',faint:'rgba(236,238,241,.15)',shadow:'rgba(0,0,0,.28)',ink:'#eceef1',soft:'#a9aeb6',
 deck:['#2b2e33','#202226','#17181b'],steel:['#565b63','#3c4047','#292c31'],dark:['#ffffff','#dfe2e6','#a4a9b1'],glass:'rgba(255,255,255,.08)',
 pin:['#dfe2e6','#8d939c','#5d626a'],acc:['#ff8a55','#ff4f00','#b83900'],key:['#9dbaff','#5b8cff','#3a62c4'],val:['#7ae2b9','#2fc48d','#1b8a61'],
 word:'#141517',onacc:'#141517',win:'#0b0c0d',wintext:'#eceef1',keyt:'#9dbaff',valt:'#5fdcab',panel:'#0c0d0e',cell:'#26292e',accT:'#ff8a55'}};
let C=TH.light, zoom=1;
function theme(){C=TH[matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'];dirty=true}

/* ---------- drawing ---------- */
const lw=w=>{ctx.lineWidth=w/zoom};
function poly(pts,fill,stroke,w=1){ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;lw(w);ctx.stroke()}}
function line(pts,stroke,w=1){ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.strokeStyle=stroke;lw(w);ctx.stroke()}
function box(x,y,z,w,d,h,m,edge=C.edge){
  const a=pr(x,y+d,z),b=pr(x+w,y+d,z),c=pr(x+w,y,z),A=pr(x,y+d,z+h),B=pr(x+w,y+d,z+h),D=pr(x+w,y,z+h),E=pr(x,y,z+h);
  poly([a,b,B,A],m[1]);poly([b,c,D,B],m[2]);poly([A,B,D,E],m[0]);
  if(edge){line([A,B,b],C.faint,.8);line([B,D],C.faint,.8);poly([a,b,c,D,E,A],null,edge,1)}
}
const cache=new Map();
function slab(x,y,z,w,d,h,r,m,bevel=0){ // rounded solid from the kit, shaded by facing
  const k=[w,d,h,r,bevel].map(v=>v.toFixed(1)).join();let p=cache.get(k);
  if(!p){const s=slabOf({x:0,y:0,w,d,r},0,h,P,5,bevel);p={f:new Path2D(s.fill),s:s.shades.map(q=>q?new Path2D(q):null),t:new Path2D(s.top),c:new Path2D(s.crease+(s.bevel||'')),o:new Path2D(s.outline)};if(cache.size>400)cache.clear();cache.set(k,p)}
  const [u,v]=pr(x,y,z);ctx.save();ctx.translate(u,v);
  ctx.fillStyle=m[1];ctx.fill(p.f);[m[2],m[2],m[1],m[1]].forEach((c,i)=>{if(p.s[i]){ctx.fillStyle=c;ctx.fill(p.s[i])}});
  ctx.fillStyle=m[0];ctx.fill(p.t);ctx.strokeStyle=C.faint;lw(.8);ctx.stroke(p.c);ctx.strokeStyle=C.edge;lw(1);ctx.stroke(p.o);ctx.restore();
}
function shadow(x,y,z,w,d,grow=14){ctx.fillStyle=C.shadow;for(let i=4;i--;){const g=grow*(i+1)/4;poly([pr(x-g,y+d+g,z),pr(x+w+g,y+d+g,z),pr(x+w+g,y-g,z),pr(x-g,y-g,z)],C.shadow)}}
const EL=Math.sin(26*Math.PI/180);
function cyl(x,y,z,r,h,m,cap=true){
  const [u,v]=pr(x,y,z),t=v+h*Zy,g=ctx.createLinearGradient(u-r,0,u+r,0);
  g.addColorStop(0,m[1]);g.addColorStop(.3,m[0]);g.addColorStop(.62,m[1]);g.addColorStop(1,m[2]);
  ctx.beginPath();ctx.moveTo(u-r,t);ctx.lineTo(u-r,v);ctx.ellipse(u,v,r,r*EL,0,Math.PI,0,true);ctx.lineTo(u+r,t);ctx.closePath();
  ctx.fillStyle=g;ctx.fill();ctx.strokeStyle=C.edge;lw(1);ctx.stroke();
  if(cap){ctx.beginPath();ctx.ellipse(u,t,r,r*EL,0,0,7);ctx.fillStyle=m[0];ctx.fill();ctx.stroke()}
}
function ball(u,v,r,m,a=1,edge=true){const g=ctx.createRadialGradient(u-r*.35,v-r*.4,r*.1,u,v,r);g.addColorStop(0,m[0]);g.addColorStop(.6,m[1]);g.addColorStop(1,m[2]);ctx.globalAlpha=a;ctx.beginPath();ctx.arc(u,v,r,0,7);ctx.fillStyle=g;ctx.fill();if(edge){ctx.strokeStyle=C.edge;lw(.8);ctx.stroke()}ctx.globalAlpha=1}
function glow(u,v,r,a){const g=ctx.createRadialGradient(u,v,0,u,v,r);g.addColorStop(0,'rgba(255,79,0,'+.75*a+')');g.addColorStop(.35,'rgba(255,79,0,'+.32*a+')');g.addColorStop(1,'rgba(255,79,0,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(u,v,r,0,7);ctx.fill()}
const FONT=(s,w=600)=>`${w} ${s}px Geist, system-ui, sans-serif`;
/* text engraved on a face that looks at the viewer (+y) */
function text(str,x,y,z,size,color,align='center',weight=600,max=0){
  const [u,v]=pr(x,y,z);ctx.save();ctx.transform(X[0],X[1],0,-Zy,u,v);ctx.font=FONT(size,weight);ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=color;
  if(max)ctx.fillText(str,0,0,max);else ctx.fillText(str,0,0);ctx.restore();
}
const front=(x0,x1,z0,z1,y)=>[pr(x0,y,z0),pr(x1,y,z0),pr(x1,y,z1),pr(x0,y,z1)];
function tube(pts,w,col,a=1){ctx.globalAlpha=a;ctx.lineCap='round';ctx.lineJoin='round';
  ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));
  ctx.strokeStyle=col[2];ctx.lineWidth=w+1.4/zoom;ctx.stroke();ctx.strokeStyle=col[1];ctx.lineWidth=w;ctx.stroke();
  if(w>2){ctx.save();ctx.translate(-w*.12,-w*.2);ctx.strokeStyle=col[0];ctx.lineWidth=w*.28;ctx.stroke();ctx.restore()}
  ctx.lineCap='butt';ctx.lineJoin='miter';ctx.globalAlpha=1}

/* ---------- the sentence and its measured numbers ---------- */
let D=DATA.drank, sent='drank', sel=6, head='h5_9';
const HEADS={h5_9:['Layer 5, head 9','finds who a word stands for'],h17_11:['Layer 17, head 11','gathers what the action was about'],mean:['All 384 heads','average of every head in every layer']};
const DUR=[9,9,14,10,17,11,14,13,13], S=[0]; DUR.forEach((d,i)=>S.push(S[i]+d)); const END=S[9]; S.pop();
const q=(s,w=8216)=>'“'+s+'”';
const NAMES=['Words become tokens','Tokens become numbers','Position encoding','Self-attention','Query, Key and Value','Many heads at once','Feed-forward network','Layer after layer','The answer'];
const LIKE=['Like tearing a strip of bus tickets into single tickets.','Like a student’s mark sheet: a row of numbers that describes one student.','Like the seat number on a ticket: it tells who sits where.',
'Like a noisy tea shop: you hear everyone, but you tune in to one voice.','Like a library: your request is the Query, the label on a book’s spine is the Key, and what is written inside is the Value.',
'Like fielders in a cricket team: each one watches a different part of the ground.','Like a doctor’s checklist: thousands of small checks, and only the few that fit get a tick.',
'Like writing a draft again and again: each round brings it closer to the final answer.','Like the word suggestions above your phone’s keyboard.'];
const NOTE=['','The list is called an embedding.'];
const top2=(m,s)=>m[s].map((v,j)=>[v,j]).sort((a,b)=>b[0]-a[0]).slice(0,2);
const w=j=>q(D.tokens[j]), it=j=>j===sel?'itself':w(j);
function beats(i){const a=q(D.answer),p=pct(D.top[0][1]),m=D[head],[[v1,j1],[v2,j2]]=top2(m,sel),drank=sent==='drank';
 return [
 [[0,`The sentence goes in: ${q(D.tokens.join(' ')+' …')} Which word comes next?`],[.34,'First it is cut into pieces called tokens. Here each word is one token, with its own number in the model’s word list.']],
 [[0,'The model can only work with numbers. So each token is swapped for a list of 1,024 numbers that it learned in training. The pins show 12 of them.'],[.55,'Words that are used in similar ways get similar lists. This list is called an embedding.']],
 [[0,'These lists don’t say which word came first. So every seat, 1, 2, 3 and so on, adds its own pattern of numbers to the word that sits there.'],[.4,`Here is why it matters. Swap two words: ${q(`The ${D.tokens[4]} ${D.tokens[2]} the boy`)}. Same words, but a very different meaning.`],...(drank?[[.68,'In that order, this model’s chance for “thirsty” falls from 62% to 8%.']]:[])],
 [[0,`Now the words look at each other. ${w(sel)} asks: which words before me matter?`],[.4,`A thicker cable means more attention. ${w(sel)} gives ${pct(v1)} of it to ${it(j1)}.`],...(sel===6&&head==='h5_9'?[[.72,`So the model links “he” to the boy, not to the ${D.tokens[4]}.`]]:[[.72,'It can only look back. Later words are hidden from it.']])],
 [[0,`How does it choose? ${w(sel)} sends out a Query: what am I looking for?`],[.19,'Every earlier word holds up a Key: this is what I am. The Query is tried on each Key in turn.'],[.58,`The better the fit, the bigger the share. ${w(top2(D.h5_9,sel)[0][1])} fits best and gets ${pct(top2(D.h5_9,sel)[0][0])}. All shares add up to 100%.`],[.76,`Then each word pours in its Value, the content it has to offer, by its share. ${sel===6?'“he” now carries “boy” inside it.':w(sel)+' now carries a little of each.'}`]],
 [[0,`That was one attention head. Each layer has 16 of them, all looking at the same time. Each row is one head, and it shows where ${w(sel)} looks.`],[.36,'Head 9 is the one we just saw. It has learned to find who a word like “he” stands for.'],[.66,'Head 14 has learned something else: it always looks at the word just before.']],
 [[0,'Next comes the feed-forward network. Each word goes in alone here. We follow the last word, “was”, because the next word grows out of it.'],[.3,`Its 1,024 numbers open out to 4,096 small detectors. Most stay dark. Only ${D.ffn.length} light up, about 1 in 10.`],[.64,'The brightest one pushes towards feeling words such as scared, upset and tired. The result is added back to the word.']],
 [[0,'Attention and feed-forward together make one layer. This model stacks 24 layers, and the word climbs through all of them.'],[.3,'We can peek at its best guess on the way up. Low down it is only “not”. In the middle it becomes “afraid”.'],[.7,`Near the top, ${a} takes over.`]],
 [[0,'After the last layer, every one of the 50,257 tokens in the list gets a chance to be the next word.'],[.32,`${a} gets ${p}. The next best, ${q(D.top[1][0])}, gets only ${pct(D.top[1][1])}.`],[.66,`So the answer is ${a}. It joins the sentence, and the whole machine runs again to find the word after it.`]]
 ][i]}

/* ---------- layout ---------- */
const GAP=6,BH=36,BD=24; let W=[],WA=0,L=0,xB=0,xC=0,xD=0;
function measure(){ctx.save();ctx.font=FONT(14);const f=t=>Math.max(29,Math.ceil(ctx.measureText(t).width)+13);W=D.tokens.map(f);WA=f(D.answer);ctx.restore();L=W.reduce((a,b)=>a+b,0)+GAP*7;xB=L+300;xC=xB+300;xD=xC+400;dirty=true}
const seats=o=>{let x=0;const r=[];o.forEach((i,s)=>{r[s]={x,w:W[i],i};x+=W[i]+GAP});return r};
const OA=[0,1,2,3,4,5,6,7],OB=[0,4,2,3,1,5,6,7];

let T=0,playing=false,speed=1,dirty=true,clock=0;
const on=(i,a,b)=>sm(S[i]+a*DUR[i],S[i]+b*DUR[i],T);
const cur=Array.from({length:8},(_,s)=>Array.from({length:8},(_,j)=>0)),pres=Array(8).fill(0);
const swapAt=()=>on(2,.40,.52)*(1-on(2,.88,.98));
const stamp=j=>on(2,.05+.036*j,.075+.036*j);

function counters(){ // what the window under each seat shows
  const o=[];for(let s=0;s<8;s++){let t='',a=0;
    const id=on(0,.40+.055*s,.44+.055*s),seat=stamp(s),att=on(3,.3,.42),hide=on(6,0,.06);
    if(seat<.5){t=String(D.ids[s]);a=id*(1-seat*2)}else if(att<.5){t=String(s+1);a=Math.min(1,(seat-.5)*2)*(1-att*2)}else{const hh=T>=S[5]&&T<S[6]?(on(5,.64,.7)>.5?13:8):-1,v=hh<0?D[T<S[4]?head:'h5_9'][sel][s]:D.heads5[hh][sel][s]/100;t=s>sel?'–':pct(v);a=(att-.5)*2*(1-hide);if(hh>=0)a*=on(5,.34,.4)}
    if(T>S[4]&&T<S[5]&&att>=1){a=on(4,.56,.62)}
    o.push([t,a])}
  return o}

const PROFILE=[[5,14,8,18],[16,6,18,8],[9,18,5,13],[18,8,13,5],[6,11,18,9],[13,5,9,18],[8,16,13,6],[14,9,6,16]];
function pins(x,y,z,v,h0=18,k=28,m=C.pin){for(let r=0;r<4;r++)for(let c=0;c<3;c++){const h=Math.max(1.6,h0+k*v[r*3+c]);box(x+c*7,y+r*5.2,z,4.4,3.4,h,m,h>4?C.edge:C.faint)}}
function block(x,y,z,wd,t,o={}){const m=o.lit?C.acc:C.dark,h=BH;
  slab(x,y,z,wd,BD,h,2.4,m,1);text(t,x+wd/2,y+BD,z+h/2+(o.dy||0),14,o.lit?C.onacc:C.word);
  const [u,v]=pr(x+wd,y,z+h);o.hit&&hits.push([o.hit,...pr(x,y+BD,z+h+14),...pr(x+wd,y+BD,z)])}
let hits=[];

function bench(x0,x1,y0,y1,feet=true){
  shadow(x0,y0,-44,x1-x0,y1-y0,18);
  if(feet)for(const [fx,fy] of [[x0+14,y0+12],[x1-14,y0+12],[x0+14,y1-12],[x1-14,y1-12]]){cyl(fx,fy,-44,8,3,C.deck);cyl(fx,fy,-41,5.5,13,C.steel,false)}
  slab(x0,y0,-28,x1-x0,y1-y0,28,6,C.deck,1.6);
  const a=5;poly([pr(x0+a,y1-a,0),pr(x1-a,y1-a,0),pr(x1-a,y0+a,0),pr(x0+a,y0+a,0)],null,C.faint,.8);
  for(const [sx,sy] of [[x0+11,y0+11],[x1-11,y0+11],[x0+11,y1-11],[x1-11,y1-11]]){const [u,v]=pr(sx,sy,0);ctx.beginPath();ctx.ellipse(u,v,2.2,2.2*EL,0,0,7);ctx.strokeStyle=C.edge;lw(.8);ctx.stroke()}
}
const rails=(x0,x1)=>{box(x0,3,0,x1-x0,3,3,C.steel);box(x0,18,0,x1-x0,3,3,C.steel)};
function ruler(x0,x1,y,z){for(let x=x0,i=0;x<=x1;x+=6,i++){const l=i%5?2.4:4.6;line([pr(x,y,z),pr(x,y,z-l)],i%5?C.faint:C.edge,.8)}}

function crane(back){
  // position and head height over time
  const cuts=[];let xs=0;const px=[];W.forEach((v,i)=>{xs+=v;px.push(xs)});
  let x=-58,h=0,tool=T<S[2]-1?0:1;
  if(T>=S[0]&&T<S[1]){const u=(T-S[0])/DUR[0],k=clamp((u-.36)/.05625,-1,7.6);if(u<.34)x=mix(-58,px[0]+GAP*0,sm(.26,.34,u));else if(k<7){const i=Math.floor(clamp(k,0,6)),f=clamp(k-i);const a=px[i]+GAP*(i+.5)-0,b=i<6?px[i+1]+GAP*(i+1.5):a;x=mix(a,b,sm(.55,1,f));h=Math.sin(Math.PI*clamp(f/.55))}else x=mix(px[6]+GAP*6.5,-58,sm(.78,.97,u))}
  if(T>=S[2]&&T<S[3]){const u=(T-S[2])/DUR[2],k=(u-.045)/.036;const st=seats(OA);const c=i=>st[i].x+st[i].w/2;if(k<0)x=mix(-58,c(0),sm(0,.04,u));else if(k<8){const i=Math.floor(k),f=k-i;x=i<7?mix(c(i),c(i+1),sm(.6,1,f)):c(7);h=Math.sin(Math.PI*clamp(f/.6))}else x=mix(c(7),-58,sm(.335,.42,u))}
  const yb=-22,yf=36,top=126;
  if(back){box(x-4,yb-4,0,8,8,top,C.steel);return}
  // head
  const hz=tool?mix(98,72,h):mix(74,8,h);
  box(x-1.8,10,hz+(tool?8:44),3.6,3.6,top-hz-(tool?8:44),C.steel);
  if(tool){box(x-13,0,hz,26,24,7,C.acc);}
  else{box(x-5,2,hz+40,10,20,6,C.steel);const a=C.steel;box(x-.9,0,hz,1.8,24,40,a)}
  box(x-6,yb-4,top,12,yf-yb+8,9,C.steel);box(x-8,6,top-6,16,12,20,C.dark);
  box(x-4,yf-4,0,8,8,top,C.steel);
}

function drawRow(){
  const A=seats(OA),B=seats(OB),sp=swapAt(),lift=Math.sin(Math.PI*sp);
  const u0=(T-S[0])/DUR[0],slide=(1-sm(0,.26,u0))*(L+110);
  const cut=k=>sm(.36+.05625*(k-1)+.012,.36+.05625*(k-1)+.05,u0);
  let packed=0;const pos=D.tokens.map((t,j)=>{let g=0;for(let k=1;k<=j;k++)g+=cut(k);const p={j,x:packed+g*GAP+slide,y:0,z:3,w:W[j]};packed+=W[j];return p});
  if(sp>0)for(const p of pos){const a=A[p.j],b=B[OB.indexOf(p.j)];p.x=mix(a.x,b.x,sp);if(p.j===1){p.y=13*lift;p.z=3+26*lift}if(p.j===4){p.y=-24*lift;p.z=3+44*lift}}
  const gone=T>S[6]+DUR[6]*.04&&T<S[8]+DUR[8]*.74; // "was" has left for the next machine
  const lid=on(3,.0,.06), ans=on(8,.80,.9);
  const c4=T>=S[4]&&T<S[5];
  // merge what is not cut yet into one bar
  const items=[];let i=0;while(i<8){let e=i;while(e<7&&cut(e+1)<=0)e++;items.push([i,e]);i=e+1}
  items.sort((a,b)=>{const d=k=>{const p=pos[k];return p.x*.44+p.y*.9};return d(a[0])-d(b[0])});
  for(const [a,b] of items){
    if(a!==b){const x=pos[a].x,wd=pos[b].x+pos[b].w-x;slab(x,0,3,wd,BD,BH,2.4,C.dark,1);for(let k=a;k<=b;k++)text(D.tokens[k],pos[k].x+pos[k].w/2,BD,3+BH/2,14,C.word);continue}
    const p=pos[a],j=p.j;if(j===7&&gone)continue;
    const src=(T>=S[3]&&T<S[6])?pres[j]:0;
    block(p.x,p.y,p.z,p.w,D.tokens[j],{lit:src>.5,hit:'w'+j});
    // pins on top: the token's own numbers, then its seat's numbers added
    const rise=on(1,.06+.05*j,.16+.05*j)*(1-lid);
    const gain=c4&&j===sel?on(4,.82,.95):0;
    if(rise>.01||gain>0){const sA=DATA.pos[j],sB=DATA.pos[OB.indexOf(j)],st=stamp(j);
      const v=D.emb[j].map((e,k)=>e+st*mix(sA[k],sB[k],sp));
      if(gain){const o=D.emb[top2(D.h5_9,sel)[0][1]];pins(p.x+p.w/2-9.2,1.8,p.z+BH,v.map((e,k)=>e*.4+o[k]),14*gain,20*gain,C.val)}
      else pins(p.x+p.w/2-9.2,p.y+1.8,p.z+BH,v,18*rise,28*rise)}
  }
  if(ans>0){const x=L+GAP+(1-ans)*90;block(x,0,3,WA,D.answer,{lit:true})}
}

function masts(back){
  const r=on(3,.02,.1)*(1-on(4,0,.06));if(r<=0)return;
  const st=seats(OA),h=92*r,cx=j=>st[j].x+st[j].w/2;
  if(back){for(let j=0;j<8;j++){cyl(cx(j),-12,0,4.6,3,C.steel);cyl(cx(j),-12,3,2,h-3,C.steel,false)}return}
  const list=[];
  for(let s=0;s<8;s++)if(pres[s]>.02)for(let j=0;j<=s;j++)list.push([cur[s][j],s,j]);
  list.sort((a,b)=>a[0]-b[0]);
  for(const [v,s,j] of list){const g=on(3,.12+.02*(s-j),.32+.02*(s-j));if(g<=0)continue;
    const a=cx(s),b=cx(j),pk=14+.2*Math.abs(a-b),n=26,pts=[];
    if(s===j){if(v>.004){for(let k=0;k<=n;k++){const t=k/n*g*6.283;pts.push(pr(a+9*Math.sin(t),-12,h+12-12*Math.cos(t)))}tube(pts,.8+7*v,v>.2?C.acc:C.steel,pres[s])}continue}
    for(let k=0;k<=n;k++){const t=k/n*g;pts.push(pr(mix(a,b,t),-12,h+4*pk*t*(1-t)))}
    const strong=v>.1;tube(pts,.9+8*Math.sqrt(v)*Math.sqrt(v+.05),strong?C.acc:C.steel,pres[s]);
    if(g>=1&&v>.03){const c=Math.max(2,Math.round(v*7));for(let k=0;k<c;k++){const t=1-((clock*.32+k/c)%1);const [u,y]=pr(mix(a,b,t),-12,h+4*pk*t*(1-t));ball(u,y,1.6+3.4*v,C.dark,pres[s],false)}}
  }
  for(let j=0;j<8;j++){const v=clamp(pres.reduce((z,p,k)=>z+cur[k][j],0)),[u,y]=pr(cx(j),-12,h);const lit=v*on(3,.3,.4);
    if(lit>.02)glow(u,y,12+20*lit,Math.sqrt(lit));
    ball(u,y,5.4,j>sel?C.deck:C.steel);if(lit>.02)ball(u,y,5.4,C.acc,Math.min(1,Math.sqrt(lit)*1.1),false)}
}

function cabinets(){
  const r=on(4,.02,.11)*(1-on(5,0,.07));if(r<=0)return;
  const st=seats(OA),H=142*r,share=D.h5_9[sel],best=top2(D.h5_9,sel)[0][1],show=sm(.86,1,r),Yf=-24,Yb=-54;
  const open=on(4,.70,.80)*show,done=on(4,.56,.62);
  // Query timing
  const u=(T-S[4])/DUR[4],n=sel+1,k=(u-.22)/(.33/n);
  // label column
  box(-52,Yb,0,44,Yf-Yb,H,C.steel);
  if(show>0){ctx.globalAlpha=show;text('Key',-30,Yf,H-28,14,C.keyt);text('Value',-30,Yf,H-75,14,C.valt);ctx.globalAlpha=1}
  const Q=PROFILE[best].map(v=>21-v);
  const gapOf=j=>Math.max(...PROFILE[j].map((v,i)=>v+Q[i]))-21;
  for(let j=0;j<8;j++){const {x,w:wd}=st[j],hid=j>sel;
    box(x,Yb,0,wd,Yf-Yb,H,C.steel);
    if(!show)continue;ctx.globalAlpha=show;
    if(hid){poly(front(x+4,x+wd-4,H-90,H-6,Yf),C.deck[1],C.edge,.8);for(let z=H-86;z<H-8;z+=6)line([pr(x+4,Yf,z),pr(x+wd-4,Yf,z)],C.faint,.8);ctx.globalAlpha=1;continue}
    // Key: a notched plate
    const kx=x+wd/2-11,kz=H-51,pf=PROFILE[j],pts=[[kx,kz],[kx+22,kz]];for(let i=3;i>=0;i--){pts.push([kx+5.5*(i+1),kz+6+pf[i]],[kx+5.5*i,kz+6+pf[i]])}
    poly(front(x+3,x+wd-3,H-54,H-5,Yf),C.win);poly(pts.map(([a,b])=>pr(a,Yf+.2,b)),C.key[1],C.key[0],.8);
    // Value: a drawer that opens by the word's share
    const o=2+26*open*Math.sqrt(share[j]);poly(front(x+3,x+wd-3,H-90,H-60,Yf),C.win);
    box(x+4,Yf,H-89,wd-8,o,28,[open*share[j]>.02?C.val[0]:C.steel[0],C.steel[1],C.steel[2]]);
    poly(front(x+7,x+wd-7,H-84,H-66,Yf+o),C.val[1],C.val[0],.8);const [hu,hv]=pr(x+wd/2,Yf+o,H-75);ctx.beginPath();ctx.arc(hu,hv,1.8,0,7);ctx.fillStyle=C.word;ctx.fill();
    // lamp
    const seen=clamp(k-j-.35)*Math.sqrt(share[j]);const [lu,lv]=pr(x+wd/2,-39,H+5);
    if(seen>.05)glow(lu,lv,10+17*seen,seen);
    ball(lu,lv,4.6,C.deck,show);if(seen>.05)ball(lu,lv,4.6,C.acc,seen*show,false);ctx.globalAlpha=1;
  }
  // trough that carries the poured Value to the asking word
  if(show>0&&open>0){ctx.globalAlpha=sm(0,.3,open);box(4,-19,41,L-8,9,4,C.steel);ctx.globalAlpha=1;
    const f=clamp((u-.755)/.215),tx=st[sel].x+st[sel].w/2;
    for(let j=0;j<n;j++){const c=Math.round(share[j]*16);const x0=st[j].x+st[j].w/2;for(let i=0;i<c;i++){const a=clamp(f*1.75-.75*i/Math.max(1,c));if(a<=0||a>=1)continue;let p;
      if(a<.18)p=[x0+(i%3-1)*3,mix(-4,-14,a/.18),mix(H-72,47,(a/.18)**2)];else if(a<.86)p=[mix(x0,tx,(a-.18)/.68),-14.5,47];else p=[tx,mix(-14,12,(a-.86)/.14),mix(47,43,(a-.86)/.14)+14*Math.sin(Math.PI*(a-.86)/.14)];
      const [bu,bv]=pr(...p);ball(bu,bv,3.1,C.val)}}}
  // the Query key
  if(show>0&&u<.7){const home=[st[sel].x+st[sel].w/2,8,46],hang=H+6;let p;const at=j=>st[j].x+st[j].w/2;
    if(u<.11)p=null;else if(u<.16)p=[home[0],mix(8,Yf+5,sm(.13,.16,u)),mix(20,hang+4,sm(.11,.16,u))];else if(u<.22)p=[mix(home[0],at(0),sm(.16,.21,u)),Yf+5,hang+4];
    else if(k<n){const i=Math.floor(k),f=k-i,dn=sm(0,.28,f)*(1-sm(.62,.85,f));p=[i<n-1?mix(at(i),at(i+1),sm(.8,1,f)):at(i),Yf+5,mix(hang+4,H-24+gapOf(i),dn)]}
    else p=[at(n-1),Yf+5,mix(hang+4,hang+20,sm(.55,.6,u))];
    if(p){const a=(u<.13?sm(.11,.13,u):1)*(1-sm(.64,.7,u));ctx.globalAlpha=a;const [x,y,z]=p,kx=x-11,pts=[[kx+22,z+9],[kx,z+9]];for(let i=0;i<4;i++)pts.push([kx+5.5*i,z-Q[i]],[kx+5.5*(i+1),z-Q[i]]);
      const b=pts.map(([a,c])=>pr(a,y-3,c));poly(b,C.acc[2]);poly(pts.map(([a,c])=>pr(a,y,c)),C.acc[1],C.edge,1);
      box(x-24,y-3,z+9,48,5,17,C.acc);text('Query',x,y+2,z+17.5,13.5,C.onacc);ctx.globalAlpha=1}}
}

function rack(){
  const r=on(5,.05,.17)*(1-on(6,0,.06));if(r<=0)return;const st=seats(OA),rh=8.4,H=16*rh+10,z0=46,base=z0*r;
  box(8,-46,0,8,8,base,C.steel);box(L-16,-46,0,8,8,base,C.steel);box(-6,-50,base,L+12,14,H*r,C.steel);
  poly(front(-1,L+1,base+3*r,base+(H-3)*r,-36),C.panel);
  const hl=on(5,.34,.4),to=on(5,.64,.70),row=mix(8,13,to);
  for(let h=0;h<16;h++){const z=base+(H-5-rh*(h+1))*r;for(let j=0;j<8;j++){let v=0;for(let s=0;s<8;s++)v+=pres[s]*D.heads5[h][s][j]/100;const a=st[j],show=sm(.6,1,r)*on(5,.12+.008*h,.2+.008*h);
    const pts=front(a.x+2,a.x+a.w-2,z+1,z+(rh-1)*r,-36);poly(pts,C.cell);if(v>.01&&show){ctx.globalAlpha=Math.min(1,Math.pow(v,.62))*show*(hl>0?mix(1,Math.abs(h-row)<.6?1:.4,hl):1);poly(pts,C.acc[1]);ctx.globalAlpha=1}}}
  if(hl>0){const z=base+(H-5-rh*(row+1))*r;ctx.globalAlpha=hl*(1-on(5,.96,1));poly(front(-1,L+1,z-.6,z+rh+.4,-36),null,C.word==='#ffffff'?'#fff':'#fff',2);
    box(-58,-37,z-5,54,4,18,C.acc);text(to>.5?'Head 14':'Head 9',-31,-33,z+4,13,C.onacc);ctx.globalAlpha=1}
}

/* feed-forward wall: 64 x 64 lamps, the 415 lit ones at their measured brightness */
const FX=()=>xB-92, FW=176;
function ffnWall(){
  bench(xB-112,xB+112,-62,40);rails(xB-100,xB+100);
  box(xB-100,-52,0,192+8,14,8,C.steel);box(FX()-6,-50,8,FW+12,12,FW+12,C.steel);poly(front(FX(),FX()+FW,14,14+FW,-38),C.panel);
  const c=FW/64;ctx.fillStyle=C.cell;const at=i=>[FX()+(i%64+.5)*c,14+FW-(Math.floor(i/64)+.5)*c];
  ctx.beginPath();for(let i=0;i<64;i+=2){const a=pr(FX()+i*c+c*.5,-38,14),b=pr(FX()+i*c+c*.5,-38,14+FW);ctx.moveTo(...a);ctx.lineTo(...b);const e=pr(FX(),-38,14+i*c+c*.5),g=pr(FX()+FW,-38,14+i*c+c*.5);ctx.moveTo(...e);ctx.lineTo(...g)}ctx.strokeStyle=C.cell;lw(.6);ctx.stroke();
  const p=on(6,.3,.5),off=1-on(7,0,.05);
  if(p>0){for(const [i,l] of D.ffn){const t=((i*37)%101)/101;const a=clamp((p*1.3-t)/.3)*off;if(a<=0)continue;const [x,z]=at(i),s=c*(.42+.07*l);ctx.globalAlpha=a*(.72+.05*l);poly(front(x-s,x+s,z-s,z+s,-38),l>=2?C.acc[1]:C.acc[0]);}
    ctx.globalAlpha=1;
    const b=on(6,.62,.7)*off;if(b>0){const [x,z]=at(2959),[u,v]=pr(x,-38,z);ctx.globalAlpha=b;glow(u,v,22,1);ball(u,v,4.4,C.acc);ctx.globalAlpha=b;
      const zt=z+16;line([pr(x,-38,z+4),pr(x,-35,zt)],'#fff',1.6);box(x-30,-37,zt,152,4,22,C.acc);text('scared, upset, tired …',x+45,-33,zt+11,13.5,C.onacc);ctx.globalAlpha=1}}
}
function ffnCables(){ // 1,024 numbers fan out to 4,096 detectors and back
  const g=on(6,.2,.32),off=1-on(7,0,.05);if(g<=0||off<=0)return;const x0=xB-9;
  for(let k=0;k<12;k++){const a=[x0+(k%3)*7+2,4+Math.floor(k/3)*5.2,60],bx=FX()+10+k*(FW-20)/11,n=20,pts=[];for(let i=0;i<=n;i++){const t=i/n*g;pts.push(pr(mix(a[0],bx,t*t*(3-2*t)),mix(a[1],-37,t),mix(a[2],15,t)+34*4*t*(1-t)*.6))}tube(pts,1.1,C.steel,off);
    const back=on(6,.74,.75)>0,f=back?1-((clock*.5+k*.083)%1):(clock*.5+k*.083)%1;if(g>=1){const t=f;const [u,v]=pr(mix(a[0],bx,t*t*(3-2*t)),mix(a[1],-37,t),mix(a[2],15,t)+34*4*t*(1-t)*.6);ball(u,v,2.3,back?C.val:C.acc,off,false)}}
}
function was(){ // the last word travels from machine to machine
  if(T<S[6]+DUR[6]*.04||T>S[8]+DUR[8]*.74)return;const st=seats(OA)[7];
  const a=on(6,.04,.18),b=on(7,.0,.1),c=on(8,0,.1);const x=mix(mix(mix(st.x,xB-st.w/2,a),xC+34-st.w/2,b),xD-104,c);
  const z=3+liftZ();block(x,0,z,st.w,'was',{lit:true});
  const up=on(6,.14,.2),add=on(6,.76,.95),v=D.emb[7].map((e,k)=>e+DATA.pos[7][k]+add*.5*Math.sin(k*2.3)+on(7,.1,.9)*.45*Math.sin(k*1.7+layer()*.7));
  if(up>0)pins(x+st.w/2-9.2,1.8,z+BH,v,18*up,24*up,add>.5?C.val:C.pin)
}
/* the tower: 24 layers, coloured by which guess leads there */
const FLOOR=7.6,layer=()=>24*clamp(((T-S[7])/DUR[7]-.12)/.76);
const liftZ=()=>{const up=layer()*FLOOR;return up*(1-on(8,0,.04))+ (T>=S[8]?0:0)};
function tower(){
  bench(xC-20,xC+190,-74,40);const l=layer(),fl=Math.floor(l+1e-6);
  const col=g=>g===D.answer?C.acc:g==='afraid'?C.key:C.steel;
  for(let i=1;i<=24;i++){const z=(i-1)*FLOOR,g=D.lens[i][0],lit=i<=fl;
    box(xC,-66,z,70,54,FLOOR*.42,lit?col(g):C.dark);box(xC+3,-63,z+FLOOR*.42,64,48,FLOOR*.58,C.steel,C.faint)}
  box(xC,-66,24*FLOOR,70,54,5,C.steel);
  box(xC+24,-10,0,4,4,24*FLOOR+12,C.steel);box(xC+44,-10,0,4,4,24*FLOOR+12,C.steel);
  // which guess led where
  const tag=(txt,a,b,c)=>{if(fl>=b){const z=(a+b-1)/2*FLOOR+2;ctx.globalAlpha=sm(b,b+1,l+.5);text(txt,xC-6,-12,z,13.5,c,'right');ctx.globalAlpha=1}};
  const lead=(g)=>{const r=[];D.lens.forEach((e,i)=>{if(i&&e[0]===g)r.push(i)});return r};
  const n=lead('not'),f=lead('afraid').filter(i=>i<18);
  tag('not',n[0],n[n.length-1],C.soft);tag('afraid',f[0],f[f.length-1],C.keyt);
}
function guess(){ // board that rides on the lift and shows the best guess at this layer
  if(T<S[7]||T>S[8]+1)return;const a=on(7,.08,.12)*(1-on(8,0,.05)),l=Math.max(1,Math.min(24,Math.round(layer()))),[g,p]=D.lens[l];if(a<=0)return;
  const z=liftZ()+2,x=xC+66;ctx.globalAlpha=a;const c=g===D.answer?C.acc:g==='afraid'?C.key:C.dark;
  box(xC+52,8,z+10,16,3,3,C.steel);box(x,6,z,112,6,42,c);const tc=c===C.acc?C.onacc:c===C.key?'#fff':C.word;text(g,x+8,12,z+27,17,tc,'left');text(pct(p),x+8,12,z+11,12.5,tc,'left',500);text('layer '+l,x+104,12,z+11,12.5,tc,'right',500);ctx.globalAlpha=1
}
function platform(){if(T<S[7]||T>=S[8])return;const z=liftZ();if(z>0)box(xC+6,-4,z-2,60,32,3.5,C.steel)}

/* answer: glass tubes filled to each word's chance */
function answer(){
  const n=5,pit=56,x0=xD-14;bench(xD-126,xD+n*pit+62,-52,40);
  box(xD-60,-32,0,n*pit+100,14,9,C.steel);
  const rest=1-D.top.slice(0,n).reduce((a,b)=>a+b[1],0),all=[...D.top.slice(0,n),['all others',rest]],H=132;
  all.forEach(([t,p],i)=>{const other=i===n,x=x0+pit*i+(other?8:0),r=other?17:14,f=on(8,.10+.03*i,.36+.03*i)*p,z=9,win=i===0;
    cyl(x,-25,z,r+3,5,C.steel);const [u,v]=pr(x,-25,z+5),hh=H*-Zy;
    ctx.fillStyle=C.glass;ctx.beginPath();ctx.rect(u-r,v-hh,2*r,hh);ctx.fill();
    if(f>.002){const m=win?C.acc:C.pin;cyl(x,-25,z+5,r-1.6,H*f/.8,m)}
    ctx.strokeStyle=C.edge;lw(1);ctx.beginPath();ctx.moveTo(u-r,v-hh);ctx.lineTo(u-r,v);ctx.ellipse(u,v,r,r*EL,0,Math.PI,0,true);ctx.lineTo(u+r,v-hh);ctx.stroke();ctx.beginPath();ctx.ellipse(u,v-hh,r,r*EL,0,0,7);ctx.stroke();
    ctx.strokeStyle='rgba(255,255,255,.5)';lw(2.2);ctx.beginPath();ctx.moveTo(u-r*.62,v-hh+7);ctx.lineTo(u-r*.62,v-3);ctx.stroke();
    ctx.globalAlpha=on(8,.14+.03*i,.2+.03*i);ctx.font=FONT(15);ctx.textAlign='center';const deep=f/.8*H>H-24;ctx.fillStyle=win?(deep?C.onacc:C.accT):C.ink;ctx.fillText(pct(p),u,v-H*f/.8*-Zy-(deep?-20:10));ctx.globalAlpha=1;
    text(t,x+(other?2:0),40,-14,12.5,win?C.accT:C.ink,'center',win?700:500)});
  tube([pr(xD-68,-14,30),pr(xD-62,-26,30),pr(xD-52,-26,12)],4,C.steel);
}
function born(){const o=on(8,.5,.62)*(1-on(8,.72,.74));if(o>0)block(xD-14-WA/2+6*o,mix(-30,16,o),3,WA,D.answer,{lit:true})}
function bridge(a,b){shadow(a,0,-20,b-a,BD,6);slab(a,-3,-10,b-a,30,10,2,C.deck);rails(a,b)}

/* ---------- camera ---------- */
function camera(){
  const row=[L/2,4,50,L*X[0]+44,L*X[1]+232],close=x=>[x,6,46,168,170];
  const st=seats(OA),mid=j=>st[j].x+st[j].w/2,wide=[L/2-14,4,72,L*X[0]+74,L*X[1]+262];
  const K=[[0,row],[S[0]+DUR[0]*.9,row],[S[1]+DUR[1]*.12,close(mid(1)+14)],[S[1]+DUR[1]*.42,close(mid(1)+22)],[S[1]+DUR[1]*.75,row],[S[2]+DUR[2]*.95,row],[S[3]+DUR[3]*.1,[L/2,4,58,L*X[0]+44,L*X[1]+242]],[S[3]+DUR[3]*.96,[L/2,4,58,L*X[0]+44,L*X[1]+242]],
    [S[4]+DUR[4]*.06,wide],[S[4]+DUR[4]*.98,wide],[S[5]+DUR[5]*.1,[L/2-14,-10,84,L*X[0]+74,L*X[1]+270]],[S[5]+DUR[5]*.98,[L/2-14,-10,84,L*X[0]+74,L*X[1]+270]],
    [S[6]+DUR[6]*.2,[xB,-6,74,250,300]],[S[6]+DUR[6]*.98,[xB,-6,77,240,304]],[S[7]+DUR[7]*.1,[xC+62,-10,78,262,304]],[S[7]+DUR[7]*.98,[xC+62,-10,99,262,324]],
    [S[8]+DUR[8]*.11,[xD+104,-6,52,384,300]],[S[8]+DUR[8]*.66,[xD+104,-6,52,384,290]],[S[8]+DUR[8]*.82,[(L+WA)/2,4,40,(L+WA)*X[0]+46,L*X[1]+232]],[END+1,[(L+WA)/2,4,40,(L+WA)*X[0]+46,L*X[1]+232]]];
  let i=0;while(i<K.length-2&&T>K[i+1][0])i++;const [a,A]=K[i],[b,B]=K[i+1],t=sm(a,b,T);return A.map((v,k)=>mix(v,B[k],t))
}

/* ---------- frame ---------- */
let vw=0,vh=0,dpr=1,view=[0,0];
function resize(){const r=fig.getBoundingClientRect();vw=r.width;vh=r.height;dpr=Math.min(devicePixelRatio||1,2.5);cv.width=Math.round(vw*dpr);cv.height=Math.round(vh*dpr);dirty=true}
function draw(){
  hits=[];const [cx,cy,cz,cw,ch]=camera();zoom=Math.min(vw/cw,vh/ch,3.4);
  const [u,v]=pr(cx,cy,cz);view=[vw/2-u*zoom,vh*.5-v*zoom];
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,cv.width,cv.height);
  ctx.setTransform(dpr*zoom,0,0,dpr*zoom,dpr*view[0],dpr*view[1]);
  const x0=-view[0]/zoom,x1=(vw-view[0])/zoom,seen=(a,b)=>b*X[0]+40>x0&&a*X[0]-60<x1; // skip machines out of view
  if(seen(-100,L+100)){
    bench(-96,L+92,-66,40);rails(-84,L+86);ruler(-84,L+80,40,0);
    crane(true);cabinets();rack();masts(true);masts(false);drawRow();
    const st=seats(OA),sb=seats(OB),sp=swapAt();counters().forEach(([t,a],s)=>{const x=mix(st[s].x,sb[s].x,sp),wd=mix(st[s].w,sb[s].w,sp);poly(front(x,x+wd,-24,-7,40),C.win,C.edge,.8);if(a>0){ctx.globalAlpha=a;text(t,x+wd/2,40,-15.2,11.6,C.wintext,'center',600,wd-3);ctx.globalAlpha=1}});
    crane(false);
  }
  if(seen(L+92,xB-112))bridge(L+92,xB-112);
  if(seen(xB-120,xB+130)){ffnWall();ffnCables()}
  if(seen(xB+112,xC-20))bridge(xB+112,xC-20);
  if(seen(xC-30,xC+190)){tower();platform()}
  if(seen(xC+190,xD-126))bridge(xC+190,xD-126);
  if(seen(xD-120,xD+360))answer();
  was();if(seen(xC-30,xC+200))guess();if(seen(xD-120,xD+360))born();
}

/* ---------- text and controls ---------- */
let stage=-1,beat='';
const stageAt=t=>{let i=8;while(i&&t<S[i]-1e-6)i--;return i};
const READ=()=>['below: number in the list','below: number in the list','below: seat number','tap any word','tap any word','layer 5, tap any word',`layer 21, ${D.ffn.length} of 4,096 lit`,`24 layers`,'50,257 tokens compared'][stage];
function words(){
  const i=stageAt(T),u=(T-S[i])/DUR[i];if(i!==stage){if((playing&&i===3&&sel!==6)||((i===4||i===5||playing&&i===3)&&head!=='h5_9')){stage=i;sel=6;head='h5_9';explain()}stage=i;$('name').textContent=NAMES[i];$('num').textContent=`Step ${i+1} of 9`;$('like').textContent=LIKE[i];$('read').textContent=READ()}
  const list=beats(i);let c=list[0][1];for(const [a,t] of list)if(u>=a-1e-6)c=t;if(c!==beat){beat=c;$('cap').textContent=c;$('t').setAttribute('aria-valuetext',`${NAMES[i]}. ${c}`)}
  if(document.activeElement!==$('t')||playing)$('t').value=Math.round(T/END*1000);
}
function follow(dt){let busy=false;const k=still.matches?1:1-Math.exp(-dt/.16),m=D[head==='h5_9'||T<S[4]?head:'h5_9'];
  for(let s=0;s<8;s++){const p=s===sel?1:0;if(Math.abs(p-pres[s])>.002){pres[s]+=(p-pres[s])*k;busy=true}else pres[s]=p;for(let j=0;j<8;j++){const t=p*m[s][j];if(Math.abs(t-cur[s][j])>.0008){cur[s][j]+=(t-cur[s][j])*k;busy=true}else cur[s][j]=t}}return busy}
const show=()=>fig.scrollIntoView({behavior:still.matches?'auto':'smooth',block:'start'});
let raf=0,last=0,visible=true,started=false;
function tick(now){raf=0;const dt=last?Math.min((now-last)/1000,.05):1/60;last=now;
  if(playing){T+=dt*speed;if(T>=END){T=END;setPlay(false)}dirty=true}
  if(follow(dt))dirty=true;
  const flows=!still.matches&&((stage===3)||(stage===6));if(flows){clock+=dt;dirty=true}
  if(dirty){dirty=false;words();draw()}
  if(visible&&(playing||dirty||flows||follow(0)))kick()}
const kick=()=>{if(!raf&&visible)raf=requestAnimationFrame(tick)};
const wake=()=>{dirty=true;if(!raf)last=0;kick()};
function setPlay(p){if(p&&T>=END-.01)T=0;playing=p;$('now').setAttribute('aria-live',p?'off':'polite');$('play').textContent=p?'Pause':T>=END-.01?'Play again':'Play';if(started)fig.classList.add('on');wake()}
function go(t,p=playing){started=true;T=clamp(t,0,END);setPlay(p)}
const REST=[.96,.5,.36,.62,.66,.55,.7,.84,.62]; // where a stage looks complete, for stepping while paused
function step(d){const i=stageAt(T);let n=clamp(i+d,0,8);if(d<0&&T-S[i]>2.2&&playing)n=i;go(playing?S[n]+.01:S[n]+DUR[n]*REST[n]);}
function pick(j){started=true;sel=j;if(!(stage===3||stage===4||stage===5)||playing){T=S[3]+DUR[3]*.62;}setPlay(false);explain()}
function explain(){
  document.querySelectorAll('#words button').forEach((b,i)=>b.setAttribute('aria-pressed',i===sel));document.querySelectorAll('#heads button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.h===head));document.querySelectorAll('#sents button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.s===sent));
  const m=D[head],[[a,i],[b,j]]=top2(m,sel);let t=sel===0?`${w(0)} is the first word, so it can only look at itself.`:`${w(sel)} looks most at ${i===sel?'itself':w(i)}, ${pct(a)}, and then at ${j===sel?'itself':w(j)}, ${pct(b)}.`;
  if(sel&&i===0&&a>.3)t+=' The first word often collects the attention that a head has no better use for.';
  if(head==='mean'&&sel)t+=' An average hides a lot: single heads look at very different words.';
  $('said').textContent=t;
  $('bars').innerHTML=D.tokens.map((x,k)=>`<div${k>sel?' class="off"':''}><span>${x}</span><span><b style="width:${k>sel?0:m[sel][k]*100}%"></b></span><span>${k>sel?'hidden':pct(m[sel][k])}</span></div>`).join('');beat='';if(stage>=0)words();dirty=true}
function setSent(s){sent=s;D=DATA[s];cache.clear();measure();chips();beat='';stage=-1;explain();wake()}
function chips(){$('words').innerHTML=D.tokens.map((t,i)=>`<button type="button" id="w${i}">${t}</button>`).join('');D.tokens.forEach((t,i)=>$('w'+i).onclick=()=>pick(i))}
$('heads').innerHTML=Object.entries(HEADS).map(([k,[a]])=>`<button type="button" data-h="${k}" id="h-${k}">${a}</button>`).join('');
document.querySelectorAll('#heads button').forEach(b=>b.onclick=()=>{started=true;head=b.dataset.h;if(head==='h17_11')sel=7;if(head==='h5_9')sel=6;T=S[3]+DUR[3]*.62;setPlay(false);explain()});
$('sents').innerHTML=[['drank','The boy drank the water'],['ate','The boy ate the rice']].map(([k,t])=>`<button type="button" data-s="${k}" id="s-${k}">${t}</button>`).join('');
document.querySelectorAll('#sents button').forEach(b=>b.onclick=()=>{setSent(b.dataset.s);show();go(S[8]+DUR[8]*.05,!still.matches);if(still.matches)go(S[8]+DUR[8]*.62,false)});
document.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{const i=+b.dataset.step;show();go(still.matches?S[i]+DUR[i]*REST[i]:S[i]+.01,!still.matches)});
$('scale').insertAdjacentHTML('beforeend',S.map((s,i)=>{let h='';for(let k=0;k<5;k++){const f=(s+DUR[i]*k/5)/END;h+=`<i class="${k?'':'m'}" style="left:calc(13px + (100% - 26px)*${f.toFixed(4)})"></i>`}return h}).join(''));
$('big').onclick=()=>{T=0;sel=6;head='h5_9';explain();started=true;setPlay(true);$('play').focus({preventScroll:true})};
$('play').onclick=()=>{if(!started){$('big').onclick();return}if(!playing&&stage>2&&stage<6){sel=6;head='h5_9';explain()}setPlay(!playing)};
$('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);
$('speed').onclick=()=>{speed={1:1.5,1.5:2,2:.5,.5:1}[speed];$('speed').textContent=speed+'×';$('speed').setAttribute('aria-label',`Speed ${speed}×`)};
$('t').addEventListener('input',e=>{started=true;T=e.target.value/1000*END;setPlay(false);words()});
fig.addEventListener('keydown',e=>{if(e.key===' '){e.preventDefault();$('play').onclick()}else if(e.key==='ArrowRight'){e.preventDefault();step(1)}else if(e.key==='ArrowLeft'){e.preventDefault();step(-1)}});
cv.addEventListener('click',e=>{const r=cv.getBoundingClientRect(),x=(e.clientX-r.left-view[0])/zoom,y=(e.clientY-r.top-view[1])/zoom;
  for(const [k,x0,y0,x1,y1] of hits){const f=clamp((x-x0)/(x1-x0));const sl=(x1-x0)*X[1]/X[0]*f;if(x>=x0-2&&x<=x1+2&&y>=y0+sl-4&&y<=y1-(x1-x0)*X[1]/X[0]*(1-f)+26){pick(+k.slice(1));return}}});
new ResizeObserver(()=>{resize();wake()}).observe(fig);
new IntersectionObserver(es=>{visible=es[es.length-1].isIntersecting;if(visible)wake()},{rootMargin:'80px'}).observe(fig);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{theme();wake()});
theme();resize();measure();chips();explain();
T=S[3]+DUR[3]*REST[3];explain();setPlay(false);
requestAnimationFrame(()=>requestAnimationFrame(()=>fig.classList.add('drawn')));
document.fonts?.load('600 14px Geist').then(()=>{measure();cache.clear();wake()}).catch(()=>{});
}
