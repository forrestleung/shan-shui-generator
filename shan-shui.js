// shan-shui.js: the {Shan, Shui}* landscape generator (PRNG, noise, sprites,
// mountain planner and chunk renderer), loaded by index.html. Forked from
// github.com/LingDong-/shan-shui-inf (MIT).

// ==== PRNG ============================================================
  var Prng = new function() {
    this.s = 1234;
    this.p = 999979; //9887//983
    this.q = 999983; //9967//991
    this.m = this.p * this.q;
    this.hash = function(x) {
      var y = window.btoa(JSON.stringify(x));
      var z = 0;
      for (var i = 0; i < y.length; i++) {
        z += y.charCodeAt(i) * Math.pow(128, i);
      }
      return z;
    };
    this.seed = function(x) {
      if (x == undefined) {
        x = new Date().getTime();
      }
      var y = 0;
      var z = 0;
      function redo() {
        y = (Prng.hash(x) + z) % Prng.m;
        z += 1;
      }
      while (y % Prng.p == 0 || y % Prng.q == 0 || y == 0 || y == 1) {
        redo();
      }
      Prng.s = y;
      console.log(["int seed", Prng.s]);
      for (var i = 0; i < 10; i++) {
        Prng.next();
      }
    };
    this.next = function() {
      Prng.s = (Prng.s * Prng.s) % Prng.m;
      return Prng.s / Prng.m;
    };
    this.test = function(f) {
      var F =
        f ||
        function() {
          return Prng.next();
        };
      var t0 = new Date().getTime();
      var chart = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      for (var i = 0; i < 10000000; i++) {
        chart[Math.floor(F() * 10)] += 1;
      }
      console.log(chart);
      console.log("finished in " + (new Date().getTime() - t0));
      return chart;
    };
  }();
  Math.random = function() {
    return Prng.next();
  };
  Math.seed = function(x) {
    return Prng.seed(x);
  };

// ==== Args ===============================================================
  function parseArgs(key2f) {
    var par = window.location.href.split("?")[1];
    if (par == undefined) {
      return;
    }
    par = par.split("&");
    for (var i = 0; i < par.length; i++) {
      var e = par[i].split("=");
      try {
        key2f[e[0]](e[1]);
      } catch (e) {
        console.log(e);
      }
    }
  }
  SEED = "" + new Date().getTime();
  parseArgs({
    seed: function(x) {
      SEED = x == "" ? SEED : x;
    },
  });
  Math.seed(SEED);

// ==== PerlinNoise ============================================================
  //https://raw.githubusercontent.com/processing/p5.js/master/src/math/noise.js
  var Noise = new function() {
    var PERLIN_YWRAPB = 4;
    var PERLIN_YWRAP = 1 << PERLIN_YWRAPB;
    var PERLIN_ZWRAPB = 8;
    var PERLIN_ZWRAP = 1 << PERLIN_ZWRAPB;
    var PERLIN_SIZE = 4095;
    var perlin_octaves = 4;
    var perlin_amp_falloff = 0.5;
    var scaled_cosine = function(i) {
      return 0.5 * (1.0 - Math.cos(i * Math.PI));
    };
    var perlin;
    this.noise = function(x, y, z) {
      y = y || 0;
      z = z || 0;
      if (perlin == null) {
        perlin = new Array(PERLIN_SIZE + 1);
        for (var i = 0; i < PERLIN_SIZE + 1; i++) {
          perlin[i] = Math.random();
        }
      }
      if (x < 0) {
        x = -x;
      }
      if (y < 0) {
        y = -y;
      }
      if (z < 0) {
        z = -z;
      }
      var xi = Math.floor(x),
        yi = Math.floor(y),
        zi = Math.floor(z);
      var xf = x - xi;
      var yf = y - yi;
      var zf = z - zi;
      var rxf, ryf;
      var r = 0;
      var ampl = 0.5;
      var n1, n2, n3;
      for (var o = 0; o < perlin_octaves; o++) {
        var of = xi + (yi << PERLIN_YWRAPB) + (zi << PERLIN_ZWRAPB);
        rxf = scaled_cosine(xf);
        ryf = scaled_cosine(yf);
        n1 = perlin[of & PERLIN_SIZE];
        n1 += rxf * (perlin[(of + 1) & PERLIN_SIZE] - n1);
        n2 = perlin[(of + PERLIN_YWRAP) & PERLIN_SIZE];
        n2 += rxf * (perlin[(of + PERLIN_YWRAP + 1) & PERLIN_SIZE] - n2);
        n1 += ryf * (n2 - n1);
        of += PERLIN_ZWRAP;
        n2 = perlin[of & PERLIN_SIZE];
        n2 += rxf * (perlin[(of + 1) & PERLIN_SIZE] - n2);
        n3 = perlin[(of + PERLIN_YWRAP) & PERLIN_SIZE];
        n3 += rxf * (perlin[(of + PERLIN_YWRAP + 1) & PERLIN_SIZE] - n3);
        n2 += ryf * (n3 - n2);
        n1 += scaled_cosine(zf) * (n2 - n1);
        r += n1 * ampl;
        ampl *= perlin_amp_falloff;
        xi <<= 1;
        xf *= 2;
        yi <<= 1;
        yf *= 2;
        zi <<= 1;
        zf *= 2;
        if (xf >= 1.0) {
          xi++;
          xf--;
        }
        if (yf >= 1.0) {
          yi++;
          yf--;
        }
        if (zf >= 1.0) {
          zi++;
          zf--;
        }
      }
      return r;
    };
    this.noiseDetail = function(lod, falloff) {
      if (lod > 0) {
        perlin_octaves = lod;
      }
      if (falloff > 0) {
        perlin_amp_falloff = falloff;
      }
    };
    // forget the table so the next noise() call refills it from Math.random
    // (what a page reload does); index.html calls this on every new scene
    this.reset = function() {
      perlin = null;
    };
    this.noiseSeed = function(seed) {
      var lcg = (function() {
        var m = 4294967296,
          a = 1664525,
          c = 1013904223,
          seed,
          z;
        return {
          setSeed: function(val) {
            z = seed = (val == null ? Math.random() * m : val) >>> 0;
          },
          getSeed: function() {
            return seed;
          },
          rand: function() {
            z = (a * z + c) % m;
            return z / m;
          },
        };
      })();
      lcg.setSeed(seed);
      perlin = new Array(PERLIN_SIZE + 1);
      for (var i = 0; i < PERLIN_SIZE + 1; i++) {
        perlin[i] = lcg.rand();
      }
    };
  }();

// ==== PolyTools ============================================================
  var PolyTools = new function() {
    this.midPt = function() {
      var plist =
        arguments.length == 1 ? arguments[0] : Array.apply(null, arguments);
      return plist.reduce(
        function(acc, v) {
          /*       if (v == undefined || acc == undefined){
        console.log("ERRR");
        console.log(plist)
        return [0,0]
      } */
          return [v[0] / plist.length + acc[0], v[1] / plist.length + acc[1]];
        },
        [0, 0],
      );
    };
    this.triangulate = function(plist, args) {
      //return []
      var args = args != undefined ? args : {};
      var area = args.area != undefined ? args.area : 100;
      var convex = args.convex != undefined ? args.convex : false;
      var optimize = args.optimize != undefined ? args.optimize : true;
      function lineExpr(pt0, pt1) {
        var den = pt1[0] - pt0[0];
        var m = den == 0 ? Infinity : (pt1[1] - pt0[1]) / den;
        var k = pt0[1] - m * pt0[0];
        return [m, k];
      }
      function intersect(ln0, ln1) {
        var le0 = lineExpr(...ln0);
        var le1 = lineExpr(...ln1);
        var den = le0[0] - le1[0];
        if (den == 0) {
          return false;
        }
        var x = (le1[1] - le0[1]) / den;
        var y = le0[0] * x + le0[1];
        function onSeg(p, ln) {
          //non-inclusive
          return (
            Math.min(ln[0][0], ln[1][0]) <= p[0] &&
            p[0] <= Math.max(ln[0][0], ln[1][0]) &&
            Math.min(ln[0][1], ln[1][1]) <= p[1] &&
            p[1] <= Math.max(ln[0][1], ln[1][1])
          );
        }
        if (onSeg([x, y], ln0) && onSeg([x, y], ln1)) {
          return [x, y];
        }
        return false;
      }
      function ptInPoly(pt, plist) {
        var scount = 0;
        for (var i = 0; i < plist.length; i++) {
          var np = plist[i != plist.length - 1 ? i + 1 : 0];
          var sect = intersect(
            [plist[i], np],
            [pt, [pt[0] + 999, pt[1] + 999]],
          );
          if (sect != false) {
            scount++;
          }
        }
        return scount % 2 == 1;
      }
      function lnInPoly(ln, plist) {
        var lnc = [[0, 0], [0, 0]];
        var ep = 0.01;

        lnc[0][0] = ln[0][0] * (1 - ep) + ln[1][0] * ep;
        lnc[0][1] = ln[0][1] * (1 - ep) + ln[1][1] * ep;
        lnc[1][0] = ln[0][0] * ep + ln[1][0] * (1 - ep);
        lnc[1][1] = ln[0][1] * ep + ln[1][1] * (1 - ep);

        for (var i = 0; i < plist.length; i++) {
          var pt = plist[i];
          var np = plist[i != plist.length - 1 ? i + 1 : 0];
          if (intersect(lnc, [pt, np]) != false) {
            return false;
          }
        }
        var mid = PolyTools.midPt(ln);
        if (ptInPoly(mid, plist) == false) {
          return false;
        }
        return true;
      }

      function sidesOf(plist) {
        var slist = [];
        for (var i = 0; i < plist.length; i++) {
          var pt = plist[i];
          var np = plist[i != plist.length - 1 ? i + 1 : 0];
          var s = Math.sqrt(
            Math.pow(np[0] - pt[0], 2) + Math.pow(np[1] - pt[1], 2),
          );
          slist.push(s);
        }
        return slist;
      }
      function areaOf(plist) {
        var slist = sidesOf(plist);
        var a = slist[0],
          b = slist[1],
          c = slist[2];
        var s = (a + b + c) / 2;
        return Math.sqrt(s * (s - a) * (s - b) * (s - c));
      }
      function sliverRatio(plist) {
        var A = areaOf(plist);
        var P = sidesOf(plist).reduce(function(m, n) {
          return m + n;
        }, 0);
        return A / P;
      }
      function bestEar(plist) {
        var cuts = [];
        for (var i = 0; i < plist.length; i++) {
          var pt = plist[i];
          var lp = plist[i != 0 ? i - 1 : plist.length - 1];
          var np = plist[i != plist.length - 1 ? i + 1 : 0];
          var qlist = plist.slice();
          qlist.splice(i, 1);
          if (convex || lnInPoly([lp, np], plist)) {
            var c = [[lp, pt, np], qlist];
            if (!optimize) return c;
            cuts.push(c);
          }
        }
        var best = [plist, []];
        var bestRatio = 0;
        for (var i = 0; i < cuts.length; i++) {
          var r = sliverRatio(cuts[i][0]);
          if (r >= bestRatio) {
            best = cuts[i];
            bestRatio = r;
          }
        }
        return best;
      }
      function shatter(plist, a) {
        if (plist.length == 0) {
          return [];
        }
        if (areaOf(plist) < a) {
          return [plist];
        } else {
          var slist = sidesOf(plist);
          var ind = slist.reduce(
            (iMax, x, i, arr) => (x > arr[iMax] ? i : iMax),
            0,
          );
          var nind = (ind + 1) % plist.length;
          var lind = (ind + 2) % plist.length;
          try {
            var mid = PolyTools.midPt([plist[ind], plist[nind]]);
          } catch (err) {
            console.log(plist);
            console.log(err);
            return [];
          }
          return shatter([plist[ind], mid, plist[lind]], a).concat(
            shatter([plist[lind], plist[nind], mid], a),
          );
        }
      }
      if (plist.length <= 3) {
        return shatter(plist, area);
      } else {
        var cut = bestEar(plist);
        return shatter(cut[0], area).concat(
          PolyTools.triangulate(cut[1], args),
        );
      }
    };
  }();

// ==== Util ============================================================
  function unNan(plist) {
    if (typeof plist != "object" || plist == null) {
      return plist || 0;
    } else {
      return plist.map(unNan);
    }
  }
  //console.log(unNan([[undefined,[NaN,NaN],null],false,1]))

  function distance(p0, p1) {
    return Math.sqrt(Math.pow(p0[0] - p1[0], 2) + Math.pow(p0[1] - p1[1], 2));
  }

  function mapval(value, istart, istop, ostart, ostop) {
    return (
      ostart + (ostop - ostart) * (((value - istart) * 1.0) / (istop - istart))
    );
  }
  function loopNoise(nslist) {
    var dif = nslist[nslist.length - 1] - nslist[0];
    var bds = [100, -100];
    for (var i = 0; i < nslist.length; i++) {
      nslist[i] += (dif * (nslist.length - 1 - i)) / (nslist.length - 1);
      if (nslist[i] < bds[0]) bds[0] = nslist[i];
      if (nslist[i] > bds[1]) bds[1] = nslist[i];
    }
    for (var i = 0; i < nslist.length; i++) {
      nslist[i] = mapval(nslist[i], bds[0], bds[1], 0, 1);
    }
  }

  function randChoice(arr) {
    return arr[Math.floor(arr.length * Math.random())];
  }

  function normRand(m, M) {
    return mapval(Math.random(), 0, 1, m, M);
  }

  function wtrand(func) {
    var x = Math.random();
    var y = Math.random();
    if (y < func(x)) {
      return x;
    } else {
      return wtrand(func);
    }
  }

  function randGaussian() {
    return (
      wtrand(function(x) {
        return Math.pow(Math.E, -24 * Math.pow(x - 0.5, 2));
      }) *
        2 -
      1
    );
  }

  function bezmh(P, w) {
    w = w == undefined ? 1 : w;
    if (P.length == 2) {
      P = [P[0], PolyTools.midPt(P[0], P[1]), P[1]];
    }
    var plist = [];
    for (var j = 0; j < P.length - 2; j++) {
      var p0;
      var p1;
      var p2;
      if (j == 0) {
        p0 = P[j];
      } else {
        p0 = PolyTools.midPt(P[j], P[j + 1]);
      }
      p1 = P[j + 1];
      if (j == P.length - 3) {
        p2 = P[j + 2];
      } else {
        p2 = PolyTools.midPt(P[j + 1], P[j + 2]);
      }
      var pl = 20;
      for (var i = 0; i < pl + (j == P.length - 3); i += 1) {
        var t = i / pl;
        var u = Math.pow(1 - t, 2) + 2 * t * (1 - t) * w + t * t;
        plist.push([
          (Math.pow(1 - t, 2) * p0[0] +
            2 * t * (1 - t) * p1[0] * w +
            t * t * p2[0]) /
            u,
          (Math.pow(1 - t, 2) * p0[1] +
            2 * t * (1 - t) * p1[1] * w +
            t * t * p2[1]) /
            u,
        ]);
      }
    }
    return plist;
  }

  function poly(plist, args) {
    var args = args != undefined ? args : {};
    var xof = args.xof != undefined ? args.xof : 0;
    var yof = args.yof != undefined ? args.yof : 0;
    var fil = args.fil != undefined ? args.fil : "rgba(0,0,0,0)";
    var str = args.str != undefined ? args.str : fil;
    var wid = args.wid != undefined ? args.wid : 0;

    var canv = "<polyline points='";
    for (var i = 0; i < plist.length; i++) {
      canv +=
        " " +
        (plist[i][0] + xof).toFixed(1) +
        "," +
        (plist[i][1] + yof).toFixed(1);
    }
    canv +=
      "' style='fill:" +
      fil +
      ";stroke:" +
      str +
      ";stroke-width:" +
      wid +
      "'/>";
    return canv;
  }

// ==== Generator =============================================================

  function stroke(ptlist, args) {
    var args = args != undefined ? args : {};
    var xof = args.xof != undefined ? args.xof : 0;
    var yof = args.yof != undefined ? args.yof : 0;
    var wid = args.wid != undefined ? args.wid : 2;
    var col = args.col != undefined ? args.col : "rgba(200,200,200,0.9)";
    var noi = args.noi != undefined ? args.noi : 0.5;
    var out = args.out != undefined ? args.out : 1;
    var fun =
      args.fun != undefined
        ? args.fun
        : function(x) {
            return Math.sin(x * Math.PI);
          };

    if (ptlist.length == 0) {
      return "";
    }
    vtxlist0 = [];
    vtxlist1 = [];
    vtxlist = [];
    var n0 = Math.random() * 10;
    for (var i = 1; i < ptlist.length - 1; i++) {
      var w = wid * fun(i / ptlist.length);
      w = w * (1 - noi) + w * noi * Noise.noise(i * 0.5, n0);
      var a1 = Math.atan2(
        ptlist[i][1] - ptlist[i - 1][1],
        ptlist[i][0] - ptlist[i - 1][0],
      );
      var a2 = Math.atan2(
        ptlist[i][1] - ptlist[i + 1][1],
        ptlist[i][0] - ptlist[i + 1][0],
      );
      var a = (a1 + a2) / 2;
      if (a < a2) {
        a += Math.PI;
      }
      vtxlist0.push([
        ptlist[i][0] + w * Math.cos(a),
        ptlist[i][1] + w * Math.sin(a),
      ]);
      vtxlist1.push([
        ptlist[i][0] - w * Math.cos(a),
        ptlist[i][1] - w * Math.sin(a),
      ]);
    }

    vtxlist = [ptlist[0]]
      .concat(
        vtxlist0.concat(vtxlist1.concat([ptlist[ptlist.length - 1]]).reverse()),
      )
      .concat([ptlist[0]]);

    var canv = poly(
      vtxlist.map(function(x) {
        return [x[0] + xof, x[1] + yof];
      }),
      { fil: col, str: col, wid: out },
    );
    return canv;
  }

  function blob(x, y, args) {
    var args = args != undefined ? args : {};
    var len = args.len != undefined ? args.len : 20;
    var wid = args.wid != undefined ? args.wid : 5;
    var ang = args.ang != undefined ? args.ang : 0;
    var col = args.col != undefined ? args.col : "rgba(200,200,200,0.9)";
    var noi = args.noi != undefined ? args.noi : 0.5;
    var ret = args.ret != undefined ? args.ret : 0;
    var fun =
      args.fun != undefined
        ? args.fun
        : function(x) {
            return x <= 1
              ? Math.pow(Math.sin(x * Math.PI), 0.5)
              : -Math.pow(Math.sin((x + 1) * Math.PI), 0.5);
          };

    var reso = 20.0;
    var lalist = [];
    for (var i = 0; i < reso + 1; i++) {
      var p = (i / reso) * 2;
      var xo = len / 2 - Math.abs(p - 1) * len;
      var yo = (fun(p) * wid) / 2;
      var a = Math.atan2(yo, xo);
      var l = Math.sqrt(xo * xo + yo * yo);
      lalist.push([l, a]);
    }
    var nslist = [];
    var n0 = Math.random() * 10;
    for (var i = 0; i < reso + 1; i++) {
      nslist.push(Noise.noise(i * 0.05, n0));
    }

    loopNoise(nslist);
    var plist = [];
    for (var i = 0; i < lalist.length; i++) {
      var ns = nslist[i] * noi + (1 - noi);
      var nx = x + Math.cos(lalist[i][1] + ang) * lalist[i][0] * ns;
      var ny = y + Math.sin(lalist[i][1] + ang) * lalist[i][0] * ns;
      plist.push([nx, ny]);
    }

    if (ret == 0) {
      return poly(plist, { fil: col, str: col, wid: 0 });
    } else {
      return plist;
    }
  }

  function div(plist, reso) {
    var tl = (plist.length - 1) * reso;
    var lx = 0;
    var ly = 0;
    var rlist = [];

    for (var i = 0; i < tl; i += 1) {
      var lastp = plist[Math.floor(i / reso)];
      var nextp = plist[Math.ceil(i / reso)];
      var p = (i % reso) / reso;
      var nx = lastp[0] * (1 - p) + nextp[0] * p;
      var ny = lastp[1] * (1 - p) + nextp[1] * p;

      var ang = Math.atan2(ny - ly, nx - lx);

      rlist.push([nx, ny]);
      lx = nx;
      ly = ny;
    }

    if (plist.length > 0) {
      rlist.push(plist[plist.length - 1]);
    }
    return rlist;
  }

  var texture = function(ptlist, args) {
    var args = args != undefined ? args : {};
    var xof = args.xof != undefined ? args.xof : 0;
    var yof = args.yof != undefined ? args.yof : 0;
    var tex = args.tex != undefined ? args.tex : 400;
    var wid = args.wid != undefined ? args.wid : 1.5;
    var len = args.len != undefined ? args.len : 0.2;
    var sha = args.sha != undefined ? args.sha : 0;
    var ret = args.ret != undefined ? args.ret : 0;
    var noi =
      args.noi != undefined
        ? args.noi
        : function(x) {
            return 30 / x;
          };
    var col =
      args.col != undefined
        ? args.col
        : function(x) {
            return "rgba(100,100,100," + (Math.random() * 0.3).toFixed(3) + ")";
          };
    var dis =
      args.dis != undefined
        ? args.dis
        : function() {
            if (Math.random() > 0.5) {
              return (1 / 3) * Math.random();
            } else {
              return (1 * 2) / 3 + (1 / 3) * Math.random();
            }
          };
    var reso = [ptlist.length, ptlist[0].length];
    var texlist = [];
    for (var i = 0; i < tex; i++) {
      var mid = (dis() * reso[1]) | 0;
      //mid = (reso[1]/3+reso[1]/3*Math.random())|0

      var hlen = Math.floor(Math.random() * (reso[1] * len));

      var start = mid - hlen;
      var end = mid + hlen;
      start = Math.min(Math.max(start, 0), reso[1]);
      end = Math.min(Math.max(end, 0), reso[1]);

      var layer = (i / tex) * (reso[0] - 1);

      texlist.push([]);
      for (var j = start; j < end; j++) {
        var p = layer - Math.floor(layer);

        var x =
          ptlist[Math.floor(layer)][j][0] * p +
          ptlist[Math.ceil(layer)][j][0] * (1 - p);

        var y =
          ptlist[Math.floor(layer)][j][1] * p +
          ptlist[Math.ceil(layer)][j][1] * (1 - p);

        var ns = [
          noi(layer + 1) * (Noise.noise(x, j * 0.5) - 0.5),
          noi(layer + 1) * (Noise.noise(y, j * 0.5) - 0.5),
        ];

        texlist[texlist.length - 1].push([x + ns[0], y + ns[1]]);
      }
    }
    var canv = "";
    //SHADE
    if (sha) {
      for (var j = 0; j < texlist.length; j += 1 + (sha != 0)) {
        canv += stroke(
          texlist[j].map(function(x) {
            return [x[0] + xof, x[1] + yof];
          }),
          { col: "rgba(100,100,100,0.1)", wid: sha },
        );
      }
    }
    //TEXTURE
    for (var j = 0 + sha; j < texlist.length; j += 1 + sha) {
      canv += stroke(
        texlist[j].map(function(x) {
          return [x[0] + xof, x[1] + yof];
        }),
        { col: col(j / texlist.length), wid: wid },
      );
    }
    return ret ? texlist : canv;
  };

  var Tree = new function() {
    this.tree01 = function(x, y, args) {
      var args = args != undefined ? args : {};
      var hei = args.hei != undefined ? args.hei : 50;
      var wid = args.wid != undefined ? args.wid : 3;
      var col = args.col != undefined ? args.col : "rgba(100,100,100,0.5)";
      var noi = args.noi != undefined ? args.noi : 0.5;

      reso = 10;
      var nslist = [];
      for (var i = 0; i < reso; i++) {
        nslist.push([Noise.noise(i * 0.5), Noise.noise(i * 0.5, 0.5)]);
      }

      var leafcol;
      if (col.includes("rgba(")) {
        leafcol = col
          .replace("rgba(", "")
          .replace(")", "")
          .split(",");
      } else {
        leafcol = ["100", "100", "100", "0.5"];
      }
      var canv = "";
      var line1 = [];
      var line2 = [];
      for (var i = 0; i < reso; i++) {
        var nx = x;
        var ny = y - (i * hei) / reso;
        if (i >= reso / 4) {
          for (var j = 0; j < (reso - i) / 5; j++) {
            canv += blob(
              nx + (Math.random() - 0.5) * wid * 1.2 * (reso - i),
              ny + (Math.random() - 0.5) * wid,
              {
                len: Math.random() * 20 * (reso - i) * 0.2 + 10,
                wid: Math.random() * 6 + 3,
                ang: ((Math.random() - 0.5) * Math.PI) / 6,
                col:
                  "rgba(" +
                  leafcol[0] +
                  "," +
                  leafcol[1] +
                  "," +
                  leafcol[2] +
                  "," +
                  (Math.random() * 0.2 + parseFloat(leafcol[3])).toFixed(1) +
                  ")",
              },
            );
          }
        }
        line1.push([nx + (nslist[i][0] - 0.5) * wid - wid / 2, ny]);
        line2.push([nx + (nslist[i][1] - 0.5) * wid + wid / 2, ny]);
      }
      canv +=
        poly(line1, { fil: "none", str: col, wid: 1.5 }) +
        poly(line2, { fil: "none", str: col, wid: 1.5 });
      return canv;
    };
    this.tree02 = function(x, y, args) {
      var args = args != undefined ? args : {};
      var hei = args.hei != undefined ? args.hei : 16;
      var wid = args.wid != undefined ? args.wid : 8;
      var clu = args.clu != undefined ? args.clu : 5;
      var col = args.col != undefined ? args.col : "rgba(100,100,100,0.5)";
      var noi = args.noi != undefined ? args.noi : 0.5;

      var leafcol;
      if (col.includes("rgba(")) {
        leafcol = col
          .replace("rgba(", "")
          .replace(")", "")
          .split(",");
      } else {
        leafcol = ["100", "100", "100", "0.5"];
      }

      var canv = "";
      for (var i = 0; i < clu; i++) {
        canv += blob(
          x + randGaussian() * clu * 4,
          y + randGaussian() * clu * 4,
          {
            ang: Math.PI / 2,
            col: "rgba(100,100,100,0.8)",
            fun: function(x) {
              return x <= 1
                ? Math.pow(Math.sin(x * Math.PI) * x, 0.5)
                : -Math.pow(Math.sin((x - 2) * Math.PI * (x - 2)), 0.5);
            },
            wid: Math.random() * wid * 0.75 + wid * 0.5,
            len: Math.random() * hei * 0.75 + hei * 0.5,
            col: col,
          },
        );
      }
      return canv;
    };
    this.tree03 = function(x, y, args) {
      var args = args != undefined ? args : {};
      var hei = args.hei != undefined ? args.hei : 50;
      var wid = args.wid != undefined ? args.wid : 5;
      var ben =
        args.ben != undefined
          ? args.ben
          : function(x) {
              return 0;
            };
      var col = args.col != undefined ? args.col : "rgba(100,100,100,0.5)";
      var noi = args.noi != undefined ? args.noi : 0.5;

      reso = 10;
      var nslist = [];
      for (var i = 0; i < reso; i++) {
        nslist.push([Noise.noise(i * 0.5), Noise.noise(i * 0.5, 0.5)]);
      }

      var leafcol;
      if (col.includes("rgba(")) {
        leafcol = col
          .replace("rgba(", "")
          .replace(")", "")
          .split(",");
      } else {
        leafcol = ["100", "100", "100", "0.5"];
      }
      var canv = "";
      var blobs = "";
      var line1 = [];
      var line2 = [];
      for (var i = 0; i < reso; i++) {
        var nx = x + ben(i / reso) * 100;
        var ny = y - (i * hei) / reso;
        if (i >= reso / 5) {
          for (var j = 0; j < (reso - i) * 2; j++) {
            var shape = function(x) {
              return Math.log(50 * x + 1) / 3.95;
            };
            var ox = Math.random() * wid * 2 * shape((reso - i) / reso);
            blobs += blob(
              nx + ox * randChoice([-1, 1]),
              ny + (Math.random() - 0.5) * wid * 2,
              {
                len: ox * 2,
                wid: Math.random() * 6 + 3,
                ang: ((Math.random() - 0.5) * Math.PI) / 6,
                col:
                  "rgba(" +
                  leafcol[0] +
                  "," +
                  leafcol[1] +
                  "," +
                  leafcol[2] +
                  "," +
                  (Math.random() * 0.2 + parseFloat(leafcol[3])).toFixed(3) +
                  ")",
              },
            );
          }
        }
        line1.push([
          nx + (((nslist[i][0] - 0.5) * wid - wid / 2) * (reso - i)) / reso,
          ny,
        ]);
        line2.push([
          nx + (((nslist[i][1] - 0.5) * wid + wid / 2) * (reso - i)) / reso,
          ny,
        ]);
      }
      var lc = line1.concat(line2.reverse());
      canv += poly(lc, { fil: "white", str: col, wid: 1.5 });
      canv += blobs;
      return canv;
    };

    var branch = function(args) {
      var args = args != undefined ? args : {};
      var hei = args.hei != undefined ? args.hei : 300;
      var wid = args.wid != undefined ? args.wid : 6;
      var ang = args.ang != undefined ? args.ang : 0;
      var det = args.det != undefined ? args.det : 10;
      var ben = args.ben != undefined ? args.ben : Math.PI * 0.2;

      var tlist;
      var nx = 0;
      var ny = 0;
      tlist = [[nx, ny]];
      var a0 = 0;
      var g = 3;
      for (var i = 0; i < g; i++) {
        a0 += (ben / 2 + (Math.random() * ben) / 2) * randChoice([-1, 1]);
        nx += (Math.cos(a0) * hei) / g;
        ny -= (Math.sin(a0) * hei) / g;
        tlist.push([nx, ny]);
      }
      var ta = Math.atan2(
        tlist[tlist.length - 1][1],
        tlist[tlist.length - 1][0],
      );

      for (var i = 0; i < tlist.length; i++) {
        var a = Math.atan2(tlist[i][1], tlist[i][0]);
        var d = Math.sqrt(
          tlist[i][0] * tlist[i][0] + tlist[i][1] * tlist[i][1],
        );
        tlist[i][0] = d * Math.cos(a - ta + ang);
        tlist[i][1] = d * Math.sin(a - ta + ang);
      }

      var trlist1 = [];
      var trlist2 = [];
      var span = det;
      var tl = (tlist.length - 1) * span;
      var lx = 0;
      var ly = 0;

      for (var i = 0; i < tl; i += 1) {
        var lastp = tlist[Math.floor(i / span)];
        var nextp = tlist[Math.ceil(i / span)];
        var p = (i % span) / span;
        var nx = lastp[0] * (1 - p) + nextp[0] * p;
        var ny = lastp[1] * (1 - p) + nextp[1] * p;

        var ang = Math.atan2(ny - ly, nx - lx);
        var woff = ((Noise.noise(i * 0.3) - 0.5) * wid * hei) / 80;

        var b = 0;
        if (p == 0) {
          b = Math.random() * wid;
        }

        var nw = wid * (((tl - i) / tl) * 0.5 + 0.5);
        trlist1.push([
          nx + Math.cos(ang + Math.PI / 2) * (nw + woff + b),
          ny + Math.sin(ang + Math.PI / 2) * (nw + woff + b),
        ]);
        trlist2.push([
          nx + Math.cos(ang - Math.PI / 2) * (nw - woff + b),
          ny + Math.sin(ang - Math.PI / 2) * (nw - woff + b),
        ]);
        lx = nx;
        ly = ny;
      }

      return [trlist1, trlist2];
    };

    var twig = function(tx, ty, dep, args) {
      var args = args != undefined ? args : {};
      var dir = args.dir != undefined ? args.dir : 1;
      var sca = args.sca != undefined ? args.sca : 1;
      var wid = args.wid != undefined ? args.wid : 1;
      var ang = args.ang != undefined ? args.ang : 0;
      var lea = args.lea != undefined ? args.lea : [true, 12];

      var canv = "";
      var twlist = [];
      var tl = 10;
      var hs = Math.random() * 0.5 + 0.5;
      var fun1 = function(x) {
        return Math.pow(x, 0.5);
      };
      var fun2 = function(x) {
        return -1 / Math.pow(i / tl + 1, 5) + 1;
      };

      var tfun = randChoice([fun2]);
      var a0 = ((Math.random() * Math.PI) / 6) * dir + ang;
      for (var i = 0; i < tl; i++) {
        var mx = dir * tfun(i / tl) * 50 * sca * hs;
        var my = -i * 5 * sca;

        var a = Math.atan2(my, mx);
        var d = Math.pow(mx * mx + my * my, 0.5);

        var nx = Math.cos(a + a0) * d;
        var ny = Math.sin(a + a0) * d;

        twlist.push([nx + tx, ny + ty]);
        if ((i == ((tl / 3) | 0) || i == (((tl * 2) / 3) | 0)) && dep > 0) {
          canv += twig(nx + tx, ny + ty, dep - 1, {
            ang: ang,
            sca: sca * 0.8,
            wid: wid,
            dir: dir * randChoice([-1, 1]),
            lea: lea,
          });
        }
        if (i == tl - 1 && lea[0] == true) {
          for (var j = 0; j < 5; j++) {
            var dj = (j - 2.5) * 5;
            canv += blob(
              nx + tx + Math.cos(ang) * dj * wid,
              ny + ty + (Math.sin(ang) * dj - lea[1] / (dep + 1)) * wid,
              {
                wid: (6 + 3 * Math.random()) * wid,
                len: (15 + 12 * Math.random()) * wid,
                ang:
                  ang / 2 + Math.PI / 2 + Math.PI * 0.2 * (Math.random() - 0.5),
                col: "rgba(100,100,100," + (0.5 + dep * 0.2).toFixed(3) + ")",
                fun: function(x) {
                  return x <= 1
                    ? Math.pow(Math.sin(x * Math.PI) * x, 0.5)
                    : -Math.pow(Math.sin((x - 2) * Math.PI * (x - 2)), 0.5);
                },
              },
            );
          }
        }
      }
      canv += stroke(twlist, {
        wid: 1,
        fun: function(x) {
          return Math.cos((x * Math.PI) / 2);
        },
        col: "rgba(100,100,100,0.5)",
      });
      return canv;
    };

    var barkify = function(x, y, trlist) {
      function bark(x, y, wid, ang) {
        var len = 10 + 10 * Math.random();
        var noi = 0.5;
        var fun = function(x) {
          return x <= 1
            ? Math.pow(Math.sin(x * Math.PI), 0.5)
            : -Math.pow(Math.sin((x + 1) * Math.PI), 0.5);
        };
        var reso = 20.0;
        var canv = "";

        var lalist = [];
        for (var i = 0; i < reso + 1; i++) {
          var p = (i / reso) * 2;
          var xo = len / 2 - Math.abs(p - 1) * len;
          var yo = (fun(p) * wid) / 2;
          var a = Math.atan2(yo, xo);
          var l = Math.sqrt(xo * xo + yo * yo);
          lalist.push([l, a]);
        }
        var nslist = [];
        var n0 = Math.random() * 10;
        for (var i = 0; i < reso + 1; i++) {
          nslist.push(Noise.noise(i * 0.05, n0));
        }

        loopNoise(nslist);
        var brklist = [];
        for (var i = 0; i < lalist.length; i++) {
          var ns = nslist[i] * noi + (1 - noi);
          var nx = x + Math.cos(lalist[i][1] + ang) * lalist[i][0] * ns;
          var ny = y + Math.sin(lalist[i][1] + ang) * lalist[i][0] * ns;
          brklist.push([nx, ny]);
        }
        var fr = Math.random();
        canv += stroke(brklist, {
          wid: 0.8,
          noi: 0,
          col: "rgba(100,100,100,0.4)",
          out: 0,
          fun: function(x) {
            return Math.sin((x + fr) * Math.PI * 3);
          },
        });

        return canv;
      }
      var canv = "";

      for (var i = 2; i < trlist[0].length - 1; i++) {
        var a0 = Math.atan2(
          trlist[0][i][1] - trlist[0][i - 1][1],
          trlist[0][i][0] - trlist[0][i - 1][0],
        );
        var a1 = Math.atan2(
          trlist[1][i][1] - trlist[1][i - 1][1],
          trlist[1][i][0] - trlist[1][i - 1][0],
        );
        var p = Math.random();
        var nx = trlist[0][i][0] * (1 - p) + trlist[1][i][0] * p;
        var ny = trlist[0][i][1] * (1 - p) + trlist[1][i][1] * p;
        if (Math.random() < 0.2) {
          canv += blob(nx + x, ny + y, {
            noi: 1,
            len: 15,
            wid: 6 - Math.abs(p - 0.5) * 10,
            ang: (a0 + a1) / 2,
            col: "rgba(100,100,100,0.6)",
          });
        } else {
          canv += bark(
            nx + x,
            ny + y,
            5 - Math.abs(p - 0.5) * 10,
            (a0 + a1) / 2,
          );
        }

        if (Math.random() < 0.05) {
          var jl = Math.random() * 2 + 2;
          var xya = randChoice([
            [trlist[0][i][0], trlist[0][i][1], a0],
            [trlist[1][i][0], trlist[1][i][1], a1],
          ]);
          for (var j = 0; j < jl; j++) {
            canv += blob(
              xya[0] + x + Math.cos(xya[2]) * (j - jl / 2) * 4,
              xya[1] + y + Math.sin(xya[2]) * (j - jl / 2) * 4,
              {
                wid: 4,
                len: 4 + 6 * Math.random(),
                ang: a0 + Math.PI / 2,
                col: "rgba(100,100,100,0.6)",
              },
            );
          }
        }
      }
      var trflist = trlist[0].concat(trlist[1].slice().reverse());
      var rglist = [[]];
      for (var i = 0; i < trflist.length; i++) {
        if (Math.random() < 0.5) {
          rglist.push([]);
        } else {
          rglist[rglist.length - 1].push(trflist[i]);
        }
      }

      for (var i = 0; i < rglist.length; i++) {
        rglist[i] = div(rglist[i], 4);
        for (var j = 0; j < rglist[i].length; j++) {
          rglist[i][j][0] +=
            (Noise.noise(i, j * 0.1, 1) - 0.5) * (15 + 5 * randGaussian());
          rglist[i][j][1] +=
            (Noise.noise(i, j * 0.1, 2) - 0.5) * (15 + 5 * randGaussian());
        }
        canv += stroke(
          rglist[i].map(function(v) {
            return [v[0] + x, v[1] + y];
          }),
          { wid: 1.5, col: "rgba(100,100,100,0.7)", out: 0 },
        );
      }
      return canv;
    };

    this.tree04 = function(x, y, args) {
      var args = args != undefined ? args : {};
      var hei = args.hei != undefined ? args.hei : 300;
      var wid = args.wid != undefined ? args.wid : 6;
      var col = args.col != undefined ? args.col : "rgba(100,100,100,0.5)";
      var noi = args.noi != undefined ? args.noi : 0.5;

      var canv = "";
      var txcanv = "";
      var twcanv = "";

      var trlist = branch({ hei: hei, wid: wid, ang: -Math.PI / 2 });
      txcanv += barkify(x, y, trlist);
      trlist = trlist[0].concat(trlist[1].reverse());

      var trmlist = [];

      for (var i = 0; i < trlist.length; i++) {
        if (
          (i >= trlist.length * 0.3 &&
            i <= trlist.length * 0.7 &&
            Math.random() < 0.1) ||
          i == trlist.length / 2 - 1
        ) {
          var ba = Math.PI * 0.2 - Math.PI * 1.4 * (i > trlist.length / 2);
          var brlist = branch({
            hei: hei * (Math.random() + 1) * 0.3,
            wid: wid * 0.5,
            ang: ba,
          });

          brlist[0].splice(0, 1);
          brlist[1].splice(0, 1);
          var foff = function(v) {
            return [v[0] + trlist[i][0], v[1] + trlist[i][1]];
          };
          txcanv += barkify(x, y, [brlist[0].map(foff), brlist[1].map(foff)]);

          for (var j = 0; j < brlist[0].length; j++) {
            if (Math.random() < 0.2 || j == brlist[0].length - 1) {
              twcanv += twig(
                brlist[0][j][0] + trlist[i][0] + x,
                brlist[0][j][1] + trlist[i][1] + y,
                1,
                {
                  wid: hei / 300,
                  ang: ba > -Math.PI / 2 ? ba : ba + Math.PI,
                  sca: (0.5 * hei) / 300,
                  dir: ba > -Math.PI / 2 ? 1 : -1,
                },
              );
            }
          }
          brlist = brlist[0].concat(brlist[1].reverse());
          trmlist = trmlist.concat(
            brlist.map(function(v) {
              return [v[0] + trlist[i][0], v[1] + trlist[i][1]];
            }),
          );
        } else {
          trmlist.push(trlist[i]);
        }
      }
      canv += poly(trmlist, { xof: x, yof: y, fil: "white", str: col, wid: 0 });

      trmlist.splice(0, 1);
      trmlist.splice(trmlist.length - 1, 1);
      canv += stroke(
        trmlist.map(function(v) {
          return [v[0] + x, v[1] + y];
        }),
        {
          col:
            "rgba(100,100,100," + (0.4 + Math.random() * 0.1).toFixed(3) + ")",
          wid: 2.5,
          fun: function(x) {
            return Math.sin(1);
          },
          noi: 0.9,
          out: 0,
        },
      );

      canv += txcanv;
      canv += twcanv;
      return canv;
    };

    this.tree05 = function(x, y, args) {
      var args = args != undefined ? args : {};
      var hei = args.hei != undefined ? args.hei : 300;
      var wid = args.wid != undefined ? args.wid : 5;
      var col = args.col != undefined ? args.col : "rgba(100,100,100,0.5)";
      var noi = args.noi != undefined ? args.noi : 0.5;

      var canv = "";
      var txcanv = "";
      var twcanv = "";

      var trlist = branch({ hei: hei, wid: wid, ang: -Math.PI / 2, ben: 0 });
      txcanv += barkify(x, y, trlist);
      trlist = trlist[0].concat(trlist[1].reverse());

      var trmlist = [];

      for (var i = 0; i < trlist.length; i++) {
        var p = Math.abs(i - trlist.length * 0.5) / (trlist.length * 0.5);
        if (
          (i >= trlist.length * 0.2 &&
            i <= trlist.length * 0.8 &&
            i % 3 == 0 &&
            Math.random() > p) ||
          i == trlist.length / 2 - 1
        ) {
          var bar = Math.random() * 0.2;
          var ba =
            -bar * Math.PI - (1 - bar * 2) * Math.PI * (i > trlist.length / 2);
          var brlist = branch({
            hei: hei * (0.3 * p - Math.random() * 0.05),
            wid: wid * 0.5,
            ang: ba,
            ben: 0.5,
          });

          brlist[0].splice(0, 1);
          brlist[1].splice(0, 1);
          var foff = function(v) {
            return [v[0] + trlist[i][0], v[1] + trlist[i][1]];
          };
          //txcanv += barkify(x,y,[brlist[0].map(foff),brlist[1].map(foff)])

          for (var j = 0; j < brlist[0].length; j++) {
            if (j % 20 == 0 || j == brlist[0].length - 1) {
              twcanv += twig(
                brlist[0][j][0] + trlist[i][0] + x,
                brlist[0][j][1] + trlist[i][1] + y,
                0,
                {
                  wid: hei / 300,
                  ang: ba > -Math.PI / 2 ? ba : ba + Math.PI,
                  sca: (0.2 * hei) / 300,
                  dir: ba > -Math.PI / 2 ? 1 : -1,
                  lea: [true, 5],
                },
              );
            }
          }
          brlist = brlist[0].concat(brlist[1].reverse());
          trmlist = trmlist.concat(
            brlist.map(function(v) {
              return [v[0] + trlist[i][0], v[1] + trlist[i][1]];
            }),
          );
        } else {
          trmlist.push(trlist[i]);
        }
      }

      canv += poly(trmlist, { xof: x, yof: y, fil: "white", str: col, wid: 0 });

      trmlist.splice(0, 1);
      trmlist.splice(trmlist.length - 1, 1);
      canv += stroke(
        trmlist.map(function(v) {
          return [v[0] + x, v[1] + y];
        }),
        {
          col:
            "rgba(100,100,100," + (0.4 + Math.random() * 0.1).toFixed(3) + ")",
          wid: 2.5,
          fun: function(x) {
            return Math.sin(1);
          },
          noi: 0.9,
          out: 0,
        },
      );

      canv += txcanv;
      canv += twcanv;
      return canv;
    };

    this.tree06 = function(x, y, args) {
      var args = args != undefined ? args : {};
      var hei = args.hei != undefined ? args.hei : 100;
      var wid = args.wid != undefined ? args.wid : 6;
      var col = args.col != undefined ? args.col : "rgba(100,100,100,0.5)";
      var noi = args.noi != undefined ? args.noi : 0.5;

      var canv = "";
      var txcanv = "";
      var twcanv = "";

      function fracTree(xoff, yoff, dep, args) {
        var args = args != undefined ? args : {};
        var hei = args.hei != undefined ? args.hei : 300;
        var wid = args.wid != undefined ? args.wid : 5;
        var ang = args.ang != undefined ? args.ang : 0;
        var ben = args.ben != undefined ? args.ben : Math.PI * 0.2;

        var trlist = branch({
          hei: hei,
          wid: wid,
          ang: ang,
          ben: ben,
          det: hei / 20,
        });
        txcanv += barkify(xoff, yoff, trlist);
        trlist = trlist[0].concat(trlist[1].reverse());

        var trmlist = [];

        for (var i = 0; i < trlist.length; i++) {
          var p = Math.abs(i - trlist.length * 0.5) / (trlist.length * 0.5);
          if (
            ((Math.random() < 0.025 &&
              i >= trlist.length * 0.2 &&
              i <= trlist.length * 0.8) ||
              i == ((trlist.length / 2) | 0) - 1 ||
              i == ((trlist.length / 2) | 0) + 1) &&
            dep > 0
          ) {
            var bar = 0.02 + Math.random() * 0.08;
            var ba =
              bar * Math.PI - bar * 2 * Math.PI * (i > trlist.length / 2);

            var brlist = fracTree(
              trlist[i][0] + xoff,
              trlist[i][1] + yoff,
              dep - 1,
              {
                hei: hei * (0.7 + Math.random() * 0.2),
                wid: wid * 0.6,
                ang: ang + ba,
                ben: 0.55,
              },
            );

            for (var j = 0; j < brlist.length; j++) {
              if (Math.random() < 0.03) {
                twcanv += twig(
                  brlist[j][0] + trlist[i][0] + xoff,
                  brlist[j][1] + trlist[i][1] + yoff,
                  2,
                  {
                    ang: ba * (Math.random() * 0.5 + 0.75),
                    sca: 0.3,
                    dir: ba > 0 ? 1 : -1,
                    lea: [false, 0],
                  },
                );
              }
            }

            trmlist = trmlist.concat(
              brlist.map(function(v) {
                return [v[0] + trlist[i][0], v[1] + trlist[i][1]];
              }),
            );
          } else {
            trmlist.push(trlist[i]);
          }
        }
        return trmlist;
      }

      var trmlist = fracTree(x, y, 3, {
        hei: hei,
        wid: wid,
        ang: -Math.PI / 2,
        ben: 0,
      });

      canv += poly(trmlist, { xof: x, yof: y, fil: "white", str: col, wid: 0 });

      trmlist.splice(0, 1);
      trmlist.splice(trmlist.length - 1, 1);
      canv += stroke(
        trmlist.map(function(v) {
          return [v[0] + x, v[1] + y];
        }),
        {
          col:
            "rgba(100,100,100," + (0.4 + Math.random() * 0.1).toFixed(3) + ")",
          wid: 2.5,
          fun: function(x) {
            return Math.sin(1);
          },
          noi: 0.9,
          out: 0,
        },
      );

      canv += txcanv;
      canv += twcanv;
      return canv;
    };

    this.tree07 = function(x, y, args) {
      var args = args != undefined ? args : {};
      var hei = args.hei != undefined ? args.hei : 60;
      var wid = args.wid != undefined ? args.wid : 4;
      var ben =
        args.ben != undefined
          ? args.ben
          : function(x) {
              return Math.sqrt(x) * 0.2;
            };
      var col = args.col != undefined ? args.col : "rgba(100,100,100,1)";
      var noi = args.noi != undefined ? args.noi : 0.5;
      // DECO: alp = ink opacity, den = share of leaf blobs drawn (defaults
      // keep the original heavy look)
      var alp = args.alp != undefined ? args.alp : 0.8;
      var den = args.den != undefined ? args.den : 1;

      reso = 10;
      var nslist = [];
      for (var i = 0; i < reso; i++) {
        nslist.push([Noise.noise(i * 0.5), Noise.noise(i * 0.5, 0.5)]);
      }
      var leafcol;
      if (col.includes("rgba(")) {
        leafcol = col
          .replace("rgba(", "")
          .replace(")", "")
          .split(",");
      } else {
        leafcol = ["100", "100", "100", "1"];
      }
      var canv = "";
      var line1 = [];
      var line2 = [];
      var T = [];
      for (var i = 0; i < reso; i++) {
        var nx = x + ben(i / reso) * 100;
        var ny = y - (i * hei) / reso;
        if (i >= reso / 4 && Math.random() < den) {
          for (var j = 0; j < 1; j++) {
            var bpl = blob(
              nx + (Math.random() - 0.5) * wid * 1.2 * (reso - i) * 0.5,
              ny + (Math.random() - 0.5) * wid * 0.5,
              {
                len: Math.random() * 50 + 20,
                wid: Math.random() * 12 + 12,
                ang: (-Math.random() * Math.PI) / 6,
                col:
                  "rgba(" +
                  leafcol[0] +
                  "," +
                  leafcol[1] +
                  "," +
                  leafcol[2] +
                  "," +
                  parseFloat(leafcol[3]).toFixed(3) +
                  ")",
                fun: function(x) {
                  return x <= 1
                    ? 2.75 * x * Math.pow(1 - x, 1 / 1.8)
                    : 2.75 * (x - 2) * Math.pow(x - 1, 1 / 1.8);
                },
                ret: 1,
              },
            );

            //canv+=poly(bpl,{fil:col,wid:0})
            T = T.concat(
              PolyTools.triangulate(bpl, {
                area: 50,
                convex: true,
                optimize: false,
              }),
            );
          }
        }
        line1.push([nx + (nslist[i][0] - 0.5) * wid - wid / 2, ny]);
        line2.push([nx + (nslist[i][1] - 0.5) * wid + wid / 2, ny]);
      }

      //canv += poly(line1.concat(line2.reverse()),{fil:col,wid:0})
      T = PolyTools.triangulate(line1.concat(line2.reverse()), {
        area: 50,
        convex: true,
        optimize: true,
      }).concat(T);

      for (var k = 0; k < T.length; k++) {
        var m = PolyTools.midPt(T[k]);
        var c = (Noise.noise(m[0] * 0.02, m[1] * 0.02) * 200 + 50) | 0;
        var co = "rgba(" + c + "," + c + "," + c + "," + alp + ")";
        canv += poly(T[k], { fil: co, str: co, wid: 0 });
      }
      return canv;
    };

    this.tree08 = function(x, y, args) {
      var args = args != undefined ? args : {};
      var hei = args.hei != undefined ? args.hei : 80;
      var wid = args.wid != undefined ? args.wid : 1;
      var col = args.col != undefined ? args.col : "rgba(100,100,100,0.5)";
      var noi = args.noi != undefined ? args.noi : 0.5;

      var canv = "";
      var txcanv = "";
      var twcanv = "";

      var ang = normRand(-1, 1) * Math.PI * 0.2;

      var trlist = branch({
        hei: hei,
        wid: wid,
        ang: -Math.PI / 2 + ang,
        ben: Math.PI * 0.2,
        det: hei / 20,
      });
      //txcanv += barkify(x,y,trlist)

      trlist = trlist[0].concat(trlist[1].reverse());

      function fracTree(xoff, yoff, dep, args) {
        var args = args != undefined ? args : {};
        var ang = args.ang != undefined ? args.ang : -Math.PI / 2;
        var len = args.len != undefined ? args.len : 15;
        var ben = args.ben != undefined ? args.ben : 0;

        var fun =
          dep == 0
            ? function(x) {
                return Math.cos(0.5 * Math.PI * x);
              }
            : function(x) {
                return 1;
              };
        var spt = [xoff, yoff];
        var ept = [xoff + Math.cos(ang) * len, yoff + Math.sin(ang) * len];

        var trmlist = [[xoff, yoff], [xoff + len, yoff]];

        var bfun = randChoice([
          function(x) {
            return Math.sin(x * Math.PI);
          },
          function(x) {
            return -Math.sin(x * Math.PI);
          },
        ]);

        trmlist = div(trmlist, 10);

        for (var i = 0; i < trmlist.length; i++) {
          trmlist[i][1] += bfun(i / trmlist.length) * 2;
        }
        for (var i = 0; i < trmlist.length; i++) {
          var d = distance(trmlist[i], spt);
          var a = Math.atan2(trmlist[i][1] - spt[1], trmlist[i][0] - spt[0]);
          trmlist[i][0] = spt[0] + d * Math.cos(a + ang);
          trmlist[i][1] = spt[1] + d * Math.sin(a + ang);
        }

        var tcanv = "";
        tcanv += stroke(trmlist, {
          fun: fun,
          wid: 0.8,
          col: "rgba(100,100,100,0.5)",
        });
        if (dep != 0) {
          var nben = ben + randChoice([-1, 1]) * Math.PI * 0.001 * dep * dep;
          if (Math.random() < 0.5) {
            tcanv += fracTree(ept[0], ept[1], dep - 1, {
              ang:
                ang +
                ben +
                Math.PI *
                  randChoice([normRand(-1, 0.5), normRand(0.5, 1)]) *
                  0.2,
              len: len * normRand(0.8, 0.9),
              ben: nben,
            });
            tcanv += fracTree(ept[0], ept[1], dep - 1, {
              ang:
                ang +
                ben +
                Math.PI *
                  randChoice([normRand(-1, -0.5), normRand(0.5, 1)]) *
                  0.2,
              len: len * normRand(0.8, 0.9),
              ben: nben,
            });
          } else {
            tcanv += fracTree(ept[0], ept[1], dep - 1, {
              ang: ang + ben,
              len: len * normRand(0.8, 0.9),
              ben: nben,
            });
          }
        }
        return tcanv;
      }

      for (var i = 0; i < trlist.length; i++) {
        if (Math.random() < 0.2) {
          twcanv += fracTree(
            x + trlist[i][0],
            y + trlist[i][1],
            Math.floor(4 * Math.random()),
            { hei: 20, ang: -Math.PI / 2 - ang * Math.random() },
          );
        } else if (i == Math.floor(trlist.length / 2)) {
          twcanv += fracTree(x + trlist[i][0], y + trlist[i][1], 3, {
            hei: 25,
            ang: -Math.PI / 2 + ang,
          });
        }
      }

      canv += poly(trlist, { xof: x, yof: y, fil: "white", str: col, wid: 0 });

      canv += stroke(
        trlist.map(function(v) {
          return [v[0] + x, v[1] + y];
        }),
        {
          col:
            "rgba(100,100,100," + (0.6 + Math.random() * 0.1).toFixed(3) + ")",
          wid: 2.5,
          fun: function(x) {
            return Math.sin(1);
          },
          noi: 0.9,
          out: 0,
        },
      );

      canv += txcanv;
      canv += twcanv;
      //console.log(canv)
      return canv;
    };

    // Birch: clump of pale trunks with dark lenticel dashes and knot
    // chevrons, thin upswept branches, drooping twigs, small sparse leaves.
    // args: hei (trunk height), wid (trunk half-width), cnt (stems in clump),
    //       lea (false = bare winter birch), col (outline color)
    this.birch01 = function(x, y, args) {
      var args = args != undefined ? args : {};
      var hei = args.hei != undefined ? args.hei : 150;
      var wid = args.wid != undefined ? args.wid : 4.5;
      var cnt = args.cnt != undefined ? args.cnt : randChoice([1, 1, 2, 3]);
      var lea = args.lea != undefined ? args.lea : true;
      var col = args.col != undefined ? args.col : "rgba(100,100,100,0.5)";

      var sca = hei / 150;
      var back = ""; // leaves behind the trunks
      var trunks = "";
      var front = ""; // leaves in front of the trunks

      var leaf = function(lx, ly) {
        return blob(lx, ly, {
          len: (4 + Math.random() * 5) * Math.sqrt(sca),
          wid: (2.5 + Math.random() * 2) * Math.sqrt(sca),
          ang: Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 0.6,
          col:
            "rgba(100,100,100," + (0.25 + Math.random() * 0.3).toFixed(3) + ")",
        });
      };

      // thin hanging twig: arcs outward from (sx,sy), then droops
      var strand = function(sx, sy, dir, len) {
        var pts = [];
        var n = 8;
        var out = len * normRand(0.15, 0.4);
        for (var i = 0; i <= n; i++) {
          var u = i / n;
          pts.push([
            sx + dir * out * Math.sin((u * Math.PI) / 2),
            sy - len * 0.15 * Math.sin(u * Math.PI) + len * u * u,
          ]);
        }
        if (lea) {
          for (var i = 2; i <= n; i++) {
            if (Math.random() < 0.7) {
              var lf = leaf(
                pts[i][0] + (Math.random() - 0.5) * 4,
                pts[i][1] + (Math.random() - 0.5) * 4,
              );
              if (Math.random() < 0.6) {
                back += lf;
              } else {
                front += lf;
              }
            }
          }
        }
        return stroke(pts, {
          wid: 0.6,
          noi: 0.3,
          out: 0,
          col: "rgba(100,100,100,0.45)",
          fun: function(v) {
            return Math.cos((v * Math.PI) / 2);
          },
        });
      };

      // draw secondary stems first so the main stem sits in front
      for (var s = cnt - 1; s >= 0; s--) {
        var main = s == 0;
        var side0 = s % 2 ? 1 : -1;
        var sh = hei * (main ? 1 : normRand(0.6, 0.9));
        var sw = wid * (main ? 1 : normRand(0.6, 0.85));
        var lean = main ? normRand(-0.05, 0.05) : side0 * normRand(0.06, 0.18);
        var bx = x + (main ? 0 : side0 * wid * normRand(0.5, 1.5));
        var n0 = Math.random() * 100;

        var cen = function(t) {
          return [
            bx +
              Math.sin(lean) * sh * t +
              (Noise.noise(t * 1.5, n0) - 0.5) * sh * 0.1 * t,
            y - Math.cos(lean) * sh * t,
          ];
        };
        var hw = function(t) {
          return sw * (1 - 0.8 * t) + sw * 0.5 * Math.max(0, 1 - t * 10);
        };

        var bcanv = "";
        var marks = "";

        // BRANCHES with drooping twigs
        var nb = Math.round(normRand(3, 6) * (main ? 1 : 0.7));
        for (var b = 0; b < nb; b++) {
          var t = normRand(0.4, 0.92);
          var side = Math.random() < 0.5 ? 1 : -1;
          var c = cen(t);
          var w = hw(t);
          var L = sh * normRand(0.12, 0.28) * (1.2 - t);
          var a = -Math.PI / 2 + side * normRand(0.5, 1.0);
          var droop = normRand(0.4, 0.9);
          var m = 8;
          var px = c[0] + side * w * 0.5;
          var py = c[1];
          var pts = [[px, py]];
          for (var k = 1; k <= m; k++) {
            var ak = a + side * droop * (k / m);
            px += (Math.cos(ak) * L) / m;
            py += (Math.sin(ak) * L) / m;
            pts.push([px, py]);
          }
          bcanv += stroke(pts, {
            wid: Math.max(0.6, w * 0.45),
            noi: 0.3,
            out: 0,
            col: "rgba(100,100,100,0.55)",
            fun: function(v) {
              return 1 - v * 0.7;
            },
          });
          for (var k = Math.floor(m / 2); k <= m; k++) {
            if (Math.random() < 0.55) {
              bcanv += strand(
                pts[k][0],
                pts[k][1],
                side,
                normRand(8, 22) * sca,
              );
            }
          }
          // knot: dark chevron on the trunk just under the branch
          if (t < 0.8 && Math.random() < 0.7) {
            marks += stroke(
              div(
                [
                  [c[0] - w * 0.9, c[1] + 4 * sca],
                  [c[0] + side * w * 0.3, c[1] + 0.5],
                  [c[0] + w * 0.9, c[1] + 4 * sca],
                ],
                3,
              ),
              {
                wid: 1.1 * Math.sqrt(sca),
                noi: 0.3,
                out: 0,
                col: "rgba(100,100,100,0.8)",
              },
            );
          }
        }
        // CROWN: a few twigs hanging from the tip
        var tip = cen(1);
        for (var k = 0; k < 4; k++) {
          var tt = normRand(0.9, 1);
          var ct = cen(tt);
          bcanv += strand(
            ct[0],
            ct[1],
            k % 2 ? 1 : -1,
            normRand(10, 20) * sca,
          );
        }

        // LENTICELS: horizontal dashes from an edge, denser at the base
        for (var h = 2; h < sh * 0.9; h += normRand(2.5, 6) * Math.sqrt(sca)) {
          var t = h / sh;
          var base = t < 0.1;
          if (!base && Math.random() < 0.25) {
            continue;
          }
          var c = cen(t);
          var w = hw(t);
          var side = Math.random() < 0.5 ? 1 : -1;
          var span = base ? normRand(0.4, 1) : normRand(0.2, 0.6);
          var x0 = c[0] + side * w;
          var x1 = x0 - side * 2 * w * span;
          var tilt = (Math.random() - 0.5) * 2;
          marks += stroke(div([[x0, c[1]], [x1, c[1] + tilt]], 4), {
            wid: (base ? normRand(0.8, 1.8) : normRand(0.5, 1.2)) * Math.sqrt(sca),
            noi: 0.5,
            out: 0,
            col:
              "rgba(100,100,100," +
              (base ? 0.8 : normRand(0.55, 0.85)).toFixed(3) +
              ")",
          });
        }
        // rough dark bark near the ground: short vertical cracks
        for (var k = 0; k < 6 * Math.sqrt(sca); k++) {
          var t = normRand(0, 0.08);
          var c = cen(t);
          var w = hw(t);
          var cx = c[0] + normRand(-0.8, 0.8) * w;
          var cl = normRand(3, 9) * sca;
          marks += stroke(
            div([[cx, c[1]], [cx + normRand(-1, 1), c[1] - cl]], 4),
            {
              wid: normRand(0.6, 1.2) * Math.sqrt(sca),
              noi: 0.6,
              out: 0,
              col: "rgba(100,100,100,0.7)",
            },
          );
        }

        // TRUNK: white body + two ink edges
        var reso = 30;
        var left = [];
        var right = [];
        for (var i = 0; i < reso; i++) {
          var t = (i / (reso - 1)) * 0.97;
          var c = cen(t);
          var w = hw(t);
          left.push([c[0] - w, c[1]]);
          right.push([c[0] + w, c[1]]);
        }
        left.push(tip);
        right.push(tip);

        trunks += bcanv;
        trunks += poly(left.concat(right.slice().reverse()), {
          fil: "white",
          str: "none",
        });
        var edge = {
          wid: 1,
          noi: 0.6,
          out: 0,
          col: col,
          fun: function(v) {
            return Math.sin(1);
          },
        };
        trunks += stroke(left, edge) + stroke(right, edge);
        trunks += marks;
      }

      return back + trunks + front;
    };
  }();

  var Mount = new function() {
    var foot = function(ptlist, args) {
      var args = args != undefined ? args : {};
      var xof = args.xof != undefined ? args.xof : 0;
      var yof = args.yof != undefined ? args.yof : 0;
      var ret = args.ret != undefined ? args.ret : 0;

      var ftlist = [];
      var span = 10;
      var ni = 0;
      for (var i = 0; i < ptlist.length - 2; i += 1) {
        if (i == ni) {
          ni = Math.min(ni + randChoice([1, 2]), ptlist.length - 1);

          ftlist.push([]);
          ftlist.push([]);
          for (var j = 0; j < Math.min(ptlist[i].length / 8, 10); j++) {
            ftlist[ftlist.length - 2].push([
              ptlist[i][j][0] + Noise.noise(j * 0.1, i) * 10,
              ptlist[i][j][1],
            ]);
            ftlist[ftlist.length - 1].push([
              ptlist[i][ptlist[i].length - 1 - j][0] -
                Noise.noise(j * 0.1, i) * 10,
              ptlist[i][ptlist[i].length - 1 - j][1],
            ]);
          }

          ftlist[ftlist.length - 2] = ftlist[ftlist.length - 2].reverse();
          ftlist[ftlist.length - 1] = ftlist[ftlist.length - 1].reverse();
          for (var j = 0; j < span; j++) {
            var p = j / span;
            var x1 = ptlist[i][0][0] * (1 - p) + ptlist[ni][0][0] * p;
            var y1 = ptlist[i][0][1] * (1 - p) + ptlist[ni][0][1] * p;

            var x2 =
              ptlist[i][ptlist[i].length - 1][0] * (1 - p) +
              ptlist[ni][ptlist[i].length - 1][0] * p;
            var y2 =
              ptlist[i][ptlist[i].length - 1][1] * (1 - p) +
              ptlist[ni][ptlist[i].length - 1][1] * p;

            var vib = -1.7 * (p - 1) * Math.pow(p, 1 / 5);
            y1 += vib * 5 + Noise.noise(xof * 0.05, i) * 5;
            y2 += vib * 5 + Noise.noise(xof * 0.05, i) * 5;

            ftlist[ftlist.length - 2].push([x1, y1]);
            ftlist[ftlist.length - 1].push([x2, y2]);
          }
        }
      }
      var canv = "";
      for (var i = 0; i < ftlist.length; i++) {
        canv += poly(ftlist[i], {
          xof: xof,
          yof: yof,
          fil: "white",
          str: "none",
        });
      }
      for (var j = 0; j < ftlist.length; j++) {
        canv += stroke(
          ftlist[j].map(function(x) {
            return [x[0] + xof, x[1] + yof];
          }),
          {
            col:
              "rgba(100,100,100," +
              (0.1 + Math.random() * 0.1).toFixed(3) +
              ")",
            wid: 1,
          },
        );
      }
      return ret ? ftlist : canv;
    };

    this.mountain = function(xoff, yoff, seed, args) {
      var args = args != undefined ? args : {};
      var hei = args.hei != undefined ? args.hei : 100 + Math.random() * 400;
      var wid = args.wid != undefined ? args.wid : 400 + Math.random() * 200;
      var tex = args.tex != undefined ? args.tex : 200;
      var veg = args.veg != undefined ? args.veg : true;
      var ret = args.ret != undefined ? args.ret : 0;
      var col = args.col != undefined ? args.col : undefined;
      // DECO: how far the inner contour rings sink with depth (1 = original);
      // islands use less, or their low tops sank below the waterline
      var drop = args.drop != undefined ? args.drop : 1;

      seed = seed != undefined ? seed : 0;

      var canv = "";

      var ptlist = [];
      var h = hei;
      var w = wid;
      var reso = [10, 50];

      var hoff = 0;
      for (var j = 0; j < reso[0]; j++) {
        hoff += ((Math.random() * yoff) / 100) * drop;
        ptlist.push([]);
        for (var i = 0; i < reso[1]; i++) {
          var x = (i / reso[1] - 0.5) * Math.PI;
          var y = Math.cos(x);
          y *= Noise.noise(x + 10, j * 0.15, seed);
          var p = 1 - j / reso[0];
          ptlist[ptlist.length - 1].push([
            (x / Math.PI) * w * p,
            -y * h * p + hoff,
          ]);
        }
      }
      // SCALE: the drawn outline height (the nominal hei is about 2x it);
      // trees, houses and the pagoda are sized against this
      var sh = 1;
      for (var k = 0; k < ptlist[0].length; k++) {
        sh = Math.max(sh, -ptlist[0][k][1]);
      }

      function vegetate(treeFunc, growthRule, proofRule) {
        var veglist = [];
        for (var i = 0; i < ptlist.length; i += 1) {
          for (var j = 0; j < ptlist[i].length; j += 1) {
            if (growthRule(i, j)) {
              veglist.push([ptlist[i][j][0], ptlist[i][j][1]]);
            }
          }
        }
        for (var i = 0; i < veglist.length; i++) {
          if (proofRule(veglist, i)) {
            canv += treeFunc(veglist[i][0], veglist[i][1]);
          }
        }
      }
      //RIM
      vegetate(
        function(x, y) {
          return Tree.tree02(x + xoff, y + yoff - 5, {
            col:
              "rgba(100,100,100," +
              (Noise.noise(0.01 * x, 0.01 * y) * 0.5 * 0.3 + 0.5).toFixed(3) +
              ")",
            clu: 2,
          });
        },
        function(i, j) {
          var ns = Noise.noise(j * 0.1, seed);
          return (
            i == 0 && ns * ns * ns < 0.1 && Math.abs(ptlist[i][j][1]) / h > 0.2
          );
        },
        function(veglist, i) {
          return true;
        },
      );

      //WHITE BG
      canv += poly(ptlist[0].concat([[0, reso[0] * 4]]), {
        xof: xoff,
        yof: yoff,
        fil: "white",
        str: "none",
      });
      //OUTLINE
      canv += stroke(
        ptlist[0].map(function(x) {
          return [x[0] + xoff, x[1] + yoff];
        }),
        { col: "rgba(100,100,100,0.3)", noi: 1, wid: 3 },
      );

      canv += foot(ptlist, { xof: xoff, yof: yoff });
      canv += texture(ptlist, {
        xof: xoff,
        yof: yoff,
        tex: tex,
        sha: randChoice([0, 0, 0, 0, 5]),
        col: col,
      });

      //TOP
      vegetate(
        function(x, y) {
          return Tree.tree02(x + xoff, y + yoff, {
            col:
              "rgba(100,100,100," +
              (Noise.noise(0.01 * x, 0.01 * y) * 0.5 * 0.3 + 0.5).toFixed(3) +
              ")",
          });
        },
        function(i, j) {
          var ns = Noise.noise(i * 0.1, j * 0.1, seed + 2);
          return ns * ns * ns < 0.1 && Math.abs(ptlist[i][j][1]) / h > 0.5;
        },
        function(veglist, i) {
          return true;
        },
      );

      if (veg) {
        //MIDDLE
        vegetate(
          function(x, y) {
            // SCALE: capped at 0.3x the outline (was up to 70px on any mountain)
            var ht = Math.min(((h + y) / h) * 70, 0.3 * sh);
            ht = ht * 0.3 + Math.random() * ht * 0.7;
            return Tree.tree01(x + xoff, y + yoff, {
              hei: ht,
              wid: Math.random() * 3 + 1,
              col:
                "rgba(100,100,100," +
                (Noise.noise(0.01 * x, 0.01 * y) * 0.5 * 0.3 + 0.3).toFixed(3) +
                ")",
            });
          },
          function(i, j) {
            var ns = Noise.noise(i * 0.2, j * 0.05, seed);
            return (
              j % 2 &&
              ns * ns * ns * ns < 0.012 &&
              Math.abs(ptlist[i][j][1]) / h < 0.3
            );
          },
          function(veglist, i) {
            var counter = 0;
            for (var j = 0; j < veglist.length; j++) {
              if (
                i != j &&
                Math.pow(veglist[i][0] - veglist[j][0], 2) +
                  Math.pow(veglist[i][1] - veglist[j][1], 2) <
                  30 * 30
              ) {
                counter++;
              }
              if (counter > 2) {
                return true;
              }
            }
            return false;
          },
        );

        //BOTTOM
        vegetate(
          function(x, y) {
            // SCALE: capped at 0.4x the outline (was always 60-120px, so on
            // small mountains the trees stood taller than the summit)
            var ht = Math.min(((h + y) / h) * 120, 0.4 * sh);
            ht = ht * 0.5 + Math.random() * ht * 0.5;
            var bc = Math.random() * 0.1;
            var bp = 1;
            return Tree.tree03(x + xoff, y + yoff, {
              hei: ht,
              ben: function(x) {
                return Math.pow(x * bc, bp);
              },
              col:
                "rgba(100,100,100," +
                (Noise.noise(0.01 * x, 0.01 * y) * 0.5 * 0.3 + 0.3).toFixed(3) +
                ")",
            });
          },
          function(i, j) {
            var ns = Noise.noise(i * 0.2, j * 0.05, seed);
            return (
              (j == 0 || j == ptlist[i].length - 1) && ns * ns * ns * ns < 0.012
            );
          },
          function(veglist, i) {
            return true;
          },
        );
      }

      //BOTT ARCH (DECO: at most one building per side; the ridge ends sit
      //~24px apart, so they used to stack into staircases of 4-7 houses)
      var built = [];
      var bside = [false, false];
      vegetate(
        function(x, y) {
          var tt = randChoice([0, 0, 1, 1, 1, 2]);
          var sd = x < 0 ? 0 : 1;
          if (tt != 0) {
            if (bside[sd]) {
              return "";
            }
            bside[sd] = true;
            built.push(x + xoff);
          }
          if (tt == 1) {
            // SCALE: fewer storeys on small mountains
            var smax = sh < 100 ? 1 : sh < 180 ? 2 : 3;
            return Arch.arch02(x + xoff, y + yoff, seed, {
              wid: normRand(40, 70),
              sto: Math.min(smax, randChoice([1, 2, 2, 3])),
              rot: Math.random(),
              sty: randChoice([1, 2, 3]),
            });
          } else if (tt == 2) {
            return Arch.arch04(x + xoff, y + yoff, seed, {
              sto: Math.min(sh < 100 ? 1 : 2, randChoice([1, 1, 1, 2, 2])),
            });
          } else {
            return "";
          }
        },
        function(i, j) {
          var ns = Noise.noise(i * 0.2, j * 0.05, seed + 10);
          return (
            args.arch !== false &&
            i != 0 &&
            (j == 1 || j == ptlist[i].length - 2) &&
            ns * ns * ns * ns < 0.008
          );
        },
        function(veglist, i) {
          return true;
        },
      );
      //TOP ARCH (DECO: at most one tall pagoda per map, tracked in MEM)
      vegetate(
        function(x, y) {
          // SCALE: only on mountains 150px+ tall, and at most ~0.35x the
          // outline (it was 88-118px whatever the mountain, so all of them
          // rose above the summit)
          if (MEM.pagoda || sh < 150) {
            return "";
          }
          MEM.pagoda = true;
          var sto = randChoice([5, 7]);
          var ph = Math.max(4, Math.min(10, (0.35 * sh) / (sto == 5 ? 8.8 : 11.8)));
          return Arch.arch03(x + xoff, y + yoff, seed, {
            sto: sto,
            hei: ph,
            wid: (40 + Math.random() * 20) * (ph / 10),
          });
        },
        function(i, j) {
          return (
            i == 1 &&
            Math.abs(j - ptlist[i].length / 2) < 1 &&
            Math.random() < 0.02
          );
        },
        function(veglist, i) {
          return true;
        },
      );

      //BOTT ROCK
      vegetate(
        function(x, y) {
          // SCALE: smaller (was 37px tall, bigger than a 1-storey house)
          return Mount.rock(x + xoff, y + yoff, seed, {
            wid: 15 + Math.random() * 20,
            hei: 10 + Math.random() * 15,
            sha: 2,
          });
        },
        function(i, j) {
          return (j == 0 || j == ptlist[i].length - 1) && Math.random() < 0.1;
        },
        function(veglist, i) {
          return true;
        },
      );

      //DECO: waterfall, stone steps (maybe with a gate) and a cave along the
      //foot of the mountain. rim(u) = outline point at fraction u of width.
      var rim = function(u) {
        var j = Math.max(1, Math.min(reso[1] - 2, Math.round(u * (reso[1] - 1))));
        return ptlist[0][j];
      };
      // Pick the tallest of a few outline points in [ua, ub] that is tall
      // enough, not covered by a nearer mountain (args.cover, from the
      // planner) and at least 50px from buildings and other features.
      var cover = args.cover || [];
      var taken = built.slice();
      var spot = function(ua, ub, minh) {
        var best = null;
        for (var t = 0; t < 8; t++) {
          var p = rim(normRand(ua, ub));
          var ax = xoff + p[0];
          var ok = -p[1] > minh;
          for (var c = 0; ok && c < cover.length; c++) {
            ok = !(ax > cover[c][0] && ax < cover[c][1]);
          }
          for (var c = 0; ok && c < taken.length; c++) {
            ok = Math.abs(taken[c] - ax) >= 50;
          }
          if (ok && (!best || p[1] < best[1])) {
            best = p;
          }
        }
        if (best) {
          taken.push(xoff + best[0]);
        }
        return best;
      };
      if (veg && Math.random() < 0.35) {
        var p = spot(0.3, 0.7, 120);
        if (p) {
          canv += Deco.waterfall(xoff + p[0], yoff + 8, {
            hei: Math.min(170, -p[1] * 0.45),
            wid: normRand(10, 30),
          });
        }
      }
      if (Math.random() < 0.3) {
        var p = Math.random() < 0.5 ? spot(0.2, 0.35, 80) : spot(0.65, 0.8, 80);
        if (p) {
          canv += Deco.steps(xoff + p[0], yoff + 6, {
            hei: Math.min(120, -p[1] * 0.4),
            fig: Math.random() < 0.5,
          });
          if (Math.random() < 0.4) {
            // SCALE: was 72px tall by default, 1.4x the tallest house beside it
            canv += Deco.gate(xoff + p[0], yoff + 14, { wid: normRand(40, 55), hei: normRand(35, 45) });
          }
        }
      }
      if (Math.random() < 0.15) {
        // the cave's rock is up to ~70px tall: keep it inside the silhouette
        var p = spot(0.25, 0.75, 75);
        if (p) {
          // SCALE: smaller mouth (the rock was 2.35x the house beside it)
          canv += Deco.cave(xoff + p[0], yoff + 5, { fig: Math.random() < 0.5, wid: normRand(25, 42), hei: normRand(18, 32) });
        }
      }

      if (ret == 0) {
        return canv;
      } else {
        return [ptlist];
      }
    };

    this.flatMount = function(xoff, yoff, seed, args) {
      var args = args != undefined ? args : {};
      var hei = args.hei != undefined ? args.hei : 40 + Math.random() * 400;
      var wid = args.wid != undefined ? args.wid : 400 + Math.random() * 200;
      var tex = args.tex != undefined ? args.tex : 80;
      var cho = args.cho != undefined ? args.cho : 0.5;
      var ret = args.ret != undefined ? args.ret : 0;
      var dec = args.dec; // optional: force flatDec type (see flatDec)

      seed = seed != undefined ? seed : 0;

      var canv = "";
      var ptlist = [];
      var reso = [5, 50];
      var hoff = 0;
      var flat = [];
      for (var j = 0; j < reso[0]; j++) {
        hoff += (Math.random() * yoff) / 100;
        ptlist.push([]);
        flat.push([]);
        for (var i = 0; i < reso[1]; i++) {
          var x = (i / reso[1] - 0.5) * Math.PI;
          var y = Math.cos(x * 2) + 1;
          y *= Noise.noise(x + 10, j * 0.1, seed);
          var p = 1 - (j / reso[0]) * 0.6;
          var nx = (x / Math.PI) * wid * p;
          var ny = -y * hei * p + hoff;
          var h = 100;
          if (ny < -h * cho + hoff) {
            ny = -h * cho + hoff;
            if (flat[flat.length - 1].length % 2 == 0) {
              flat[flat.length - 1].push([nx, ny]);
            }
          } else {
            if (flat[flat.length - 1].length % 2 == 1) {
              flat[flat.length - 1].push(
                ptlist[ptlist.length - 1][ptlist[ptlist.length - 1].length - 1],
              );
            }
          }

          ptlist[ptlist.length - 1].push([nx, ny]);
        }
      }

      //WHITE BG
      canv += poly(ptlist[0].concat([[0, reso[0] * 4]]), {
        xof: xoff,
        yof: yoff,
        fil: "white",
        str: "none",
      });
      //OUTLINE
      canv += stroke(
        ptlist[0].map(function(x) {
          return [x[0] + xoff, x[1] + yoff];
        }),
        { col: "rgba(100,100,100,0.3)", noi: 1, wid: 3 },
      );

      //canv += foot(ptlist,{xof:xoff,yof:yoff})
      canv += texture(ptlist, {
        xof: xoff,
        yof: yoff,
        tex: tex,
        wid: 2,
        dis: function() {
          if (Math.random() > 0.5) {
            return 0.1 + 0.4 * Math.random();
          } else {
            return 0.9 - 0.4 * Math.random();
          }
        },
      });
      var grlist1 = [];
      var grlist2 = [];
      for (var i = 0; i < flat.length; i += 2) {
        if (flat[i].length >= 2) {
          grlist1.push(flat[i][0]);
          grlist2.push(flat[i][flat[i].length - 1]);
        }
      }

      if (grlist1.length == 0) {
        return canv;
      }
      var wb = [grlist1[0][0], grlist2[0][0]];
      for (var i = 0; i < 3; i++) {
        var p = 0.8 - i * 0.2;

        grlist1.unshift([wb[0] * p, grlist1[0][1] - 5]);
        grlist2.unshift([wb[1] * p, grlist2[0][1] - 5]);
      }
      wb = [grlist1[grlist1.length - 1][0], grlist2[grlist2.length - 1][0]];
      for (var i = 0; i < 3; i++) {
        var p = 0.6 - i * i * 0.1;
        grlist1.push([wb[0] * p, grlist1[grlist1.length - 1][1] + 1]);
        grlist2.push([wb[1] * p, grlist2[grlist2.length - 1][1] + 1]);
      }

      var d = 5;
      grlist1 = div(grlist1, d);
      grlist2 = div(grlist2, d);

      var grlist = grlist1.reverse().concat(grlist2.concat([grlist1[0]]));
      for (var i = 0; i < grlist.length; i++) {
        var v = (1 - Math.abs((i % d) - d / 2) / (d / 2)) * 0.12;
        grlist[i][0] *= 1 - v + Noise.noise(grlist[i][1] * 0.5) * v;
      }
      /*       for (var i = 0; i < ptlist.length; i++){
        canv += poly(ptlist[i],{xof:xoff,yof:yoff,str:"red",fil:"none",wid:2})
      }
 */
      canv += poly(grlist, {
        xof: xoff,
        yof: yoff,
        str: "none",
        fil: "white",
        wid: 2,
      });
      canv += stroke(grlist.map(x => [x[0] + xoff, x[1] + yoff]), {
        wid: 3,
        col: "rgba(100,100,100,0.2)",
      });

      var bound = function(plist) {
        var xmin;
        var xmax;
        var ymin;
        var ymax;
        for (var i = 0; i < plist.length; i++) {
          if (xmin == undefined || plist[i][0] < xmin) {
            xmin = plist[i][0];
          }
          if (xmax == undefined || plist[i][0] > xmax) {
            xmax = plist[i][0];
          }
          if (ymin == undefined || plist[i][1] < ymin) {
            ymin = plist[i][1];
          }
          if (ymax == undefined || plist[i][1] > ymax) {
            ymax = plist[i][1];
          }
        }
        return { xmin: xmin, xmax: xmax, ymin: ymin, ymax: ymax };
      };

      canv += this.flatDec(xoff, yoff, bound(grlist), dec);

      return canv;
    };

    // tt (optional) forces the decoration type; random when omitted.
    this.flatDec = function(xoff, yoff, grbd, tt) {
      var canv = "";

      // terraced fields (8) are no longer rolled; Deco.terraces is kept and
      // can still be forced with tt = 8
      tt = tt != undefined ? tt : randChoice([0, 0, 1, 2, 3, 4, 5, 6, 7, 9]);

      for (var j = 0; j < Math.random() * 5; j++) {
        canv += Mount.rock(
          xoff + normRand(grbd.xmin, grbd.xmax),
          yoff + (grbd.ymin + grbd.ymax) / 2 + normRand(-10, 10) + 10,
          Math.random() * 100,
          {
            wid: 10 + Math.random() * 20,
            hei: 10 + Math.random() * 20,
            sha: 2,
          },
        );
      }
      for (var j = 0; j < randChoice([0, 0, 1, 2]); j++) {
        var xr = xoff + normRand(grbd.xmin, grbd.xmax);
        var yr = yoff + (grbd.ymin + grbd.ymax) / 2 + normRand(-5, 5) + 20;
        for (var k = 0; k < 2 + Math.random() * 3; k++) {
          canv += Tree.tree08(
            Math.min(Math.max(xr + normRand(-30, 30), xoff + grbd.xmin), xoff + grbd.xmax),
            yr,
            { hei: 60 + Math.random() * 40 },
          );
        }
      }

      if (tt == 0) {
        for (var j = 0; j < Math.random() * 3; j++) {
          canv += Mount.rock(
            xoff + normRand(grbd.xmin, grbd.xmax),
            yoff + (grbd.ymin + grbd.ymax) / 2 + normRand(-5, 5) + 20,
            Math.random() * 100,
            {
              wid: 50 + Math.random() * 20,
              hei: 40 + Math.random() * 20,
              sha: 5,
            },
          );
        }
      }
      if (tt == 1) {
        var pmin = Math.random() * 0.5;
        var pmax = Math.random() * 0.5 + 0.5;
        var xmin = grbd.xmin * (1 - pmin) + grbd.xmax * pmin;
        var xmax = grbd.xmin * (1 - pmax) + grbd.xmax * pmax;
        for (var i = xmin; i < xmax; i += 30) {
          canv += Tree.tree05(
            xoff + i + 20 * normRand(-1, 1),
            yoff + (grbd.ymin + grbd.ymax) / 2 + 20,
            { hei: 80 + Math.random() * 80 }, // SCALE: was 100-300
          );
        }
        for (var j = 0; j < Math.random() * 4; j++) {
          canv += Mount.rock(
            xoff + normRand(grbd.xmin, grbd.xmax),
            yoff + (grbd.ymin + grbd.ymax) / 2 + normRand(-5, 5) + 20,
            Math.random() * 100,
            {
              wid: 50 + Math.random() * 20,
              hei: 40 + Math.random() * 20,
              sha: 5,
            },
          );
        }
      } else if (tt == 2) {
        for (var i = 0; i < randChoice([1, 1, 1, 1, 2, 2, 3]); i++) {
          var xr = normRand(grbd.xmin, grbd.xmax);
          var yr = (grbd.ymin + grbd.ymax) / 2;
          // SCALE: was the default hei 300 (taller than most front mountains)
          canv += Tree.tree04(xoff + xr, yoff + yr + 20, { hei: normRand(120, 170) });
          for (var j = 0; j < Math.random() * 2; j++) {
            canv += Mount.rock(
              xoff +
                Math.max(
                  grbd.xmin,
                  Math.min(grbd.xmax, xr + normRand(-50, 50)),
                ),
              yoff + yr + normRand(-5, 5) + 20,
              j * i * Math.random() * 100,
              {
                wid: 50 + Math.random() * 20,
                hei: 40 + Math.random() * 20,
                sha: 5,
              },
            );
          }
        }
      } else if (tt == 3) {
        for (var i = 0; i < randChoice([1, 1, 1, 1, 2, 2, 3]); i++) {
          canv += Tree.tree06(
            xoff + normRand(grbd.xmin, grbd.xmax),
            yoff + (grbd.ymin + grbd.ymax) / 2,
            // SCALE: tree06 draws ~2.7x its hei (was 60-120 -> up to 330px)
            { hei: 35 + Math.random() * 25 },
          );
        }
      } else if (tt == 4) {
        var pmin = Math.random() * 0.5;
        var pmax = Math.random() * 0.5 + 0.5;
        var xmin = grbd.xmin * (1 - pmin) + grbd.xmax * pmin;
        var xmax = grbd.xmin * (1 - pmax) + grbd.xmax * pmax;
        // DECO: spaced out and lighter (was every 20px at full ink, which
        // piled up into black masses)
        for (var i = xmin; i < xmax; i += normRand(45, 75)) {
          canv += Tree.tree07(
            xoff + i + 15 * normRand(-1, 1),
            yoff + (grbd.ymin + grbd.ymax) / 2 + normRand(-1, 1) + 0,
            { hei: normRand(40, 80), alp: 0.45, den: 0.6 },
          );
        }
      } else if (tt == 5) {
        // BIRCH GROVE: clumps spread over part of the island, drawn back
        // to front so nearer trunks overlap farther ones
        var pmin = Math.random() * 0.4;
        var pmax = Math.random() * 0.4 + 0.6;
        var xmin = grbd.xmin * (1 - pmin) + grbd.xmax * pmin;
        var xmax = grbd.xmin * (1 - pmax) + grbd.xmax * pmax;
        var ymid = (grbd.ymin + grbd.ymax) / 2;
        var lea = Math.random() < 0.85; // some groves are bare (winter)
        var grove = [];
        for (var i = xmin; i < xmax; i += normRand(25, 45)) {
          grove.push([xoff + i + normRand(-10, 10), yoff + ymid + normRand(0, 20) + 10]);
        }
        grove.sort(function(a, b) {
          return a[1] - b[1];
        });
        for (var i = 0; i < grove.length; i++) {
          canv += Tree.birch01(grove[i][0], grove[i][1], {
            hei: normRand(90, 160),
            lea: lea,
          });
        }
        for (var j = 0; j < Math.random() * 3; j++) {
          canv += Mount.rock(
            xoff + normRand(grbd.xmin, grbd.xmax),
            yoff + ymid + normRand(-5, 5) + 25,
            Math.random() * 100,
            {
              wid: 30 + Math.random() * 20,
              hei: 20 + Math.random() * 20,
              sha: 3,
            },
          );
        }
      }

      // DECO GROVES: bamboo (6), plum blossom (7), terraced fields (8),
      // weeping willows (9)
      var ymid = (grbd.ymin + grbd.ymax) / 2;
      var terr = null; // x-range of terraced fields, kept clear of bushes
      var gx = function(m) {
        return xoff + normRand(grbd.xmin * m, grbd.xmax * m);
      };
      var gy = function() {
        return yoff + ymid + 20 + normRand(-4, 4);
      };
      if (tt == 6) {
        var nb = randChoice([1, 2, 2, 3]);
        for (var i = 0; i < nb; i++) {
          canv += Deco.bamboo(gx(0.8), gy(), {});
        }
      } else if (tt == 7) {
        var pink = Math.random() < 0.5;
        var nb = randChoice([1, 2, 2, 3]);
        for (var i = 0; i < nb; i++) {
          canv += Deco.plum(gx(0.8), gy(), { pink: pink });
        }
      } else if (tt == 9) {
        var wl = [];
        var nb = randChoice([1, 2, 2, 3]);
        for (var i = 0; i < nb; i++) {
          wl.push([gx(0.75), gy()]);
        }
        wl.sort(function(p, q) {
          return p[1] - q[1];
        });
        for (var i = 0; i < wl.length; i++) {
          canv += Deco.willow(wl[i][0], wl[i][1], { sty: randChoice(["young", "old", "old"]) });
        }
      } else if (tt == 8 && grbd.xmax - grbd.xmin >= 150) {
        // (narrow islands skip the terraces: the fields were wider than the land)
        // low and wide, like fields on a gentle hill (not a steep cone)
        // a patch of fields, under half the island (was 200-340px, which
        // covered most of it)
        var tw = Math.max(110, Math.min(180, (grbd.xmax - grbd.xmin) * 0.45));
        var th = tw * normRand(0.25, 0.35);
        var tx = gx(0.3);
        terr = [tx - tw / 2, tx + tw / 2];
        canv += Deco.terraces(tx, yoff + ymid + 22, {
          wid: tw,
          hei: th,
          rows: Math.max(3, Math.round(th / 8)),
        });
      }

      // DECLUTTER: 0-12 bushes, about 6 (the old `i < 50 * Math.random()`
      // re-rolled every pass: about 9, sometimes 25+)
      var nbush = 12 * Math.random();
      for (var i = 0; i < nbush; i++) {
        var bx = xoff + normRand(grbd.xmin, grbd.xmax);
        var by = yoff + normRand(grbd.ymin, grbd.ymax);
        if (terr && bx > terr[0] && bx < terr[1]) {
          continue;
        }
        canv += Tree.tree02(bx, by);
      }

      // Pavilion goes before the props: its box has a white fill, so drawn
      // last it hid whatever stood behind it. Keep its whole span on land.
      var ts = randChoice([0, 0, 0, 0, 1]);
      if (ts == 1 && tt != 4) {
        var pw = normRand(160, 200);
        var plo = grbd.xmin + pw / 2;
        var phi = grbd.xmax - pw / 2;
        canv += Arch.arch01(
          xoff + (plo < phi ? normRand(plo, phi) : (grbd.xmin + grbd.xmax) / 2),
          yoff + (grbd.ymin + grbd.ymax) / 2 + 20,
          Math.random(),
          {
            wid: pw,
            hei: normRand(80, 100),
            per: Math.random(),
          },
        );
      }

      // DECO PROPS: people, animals and stonework, at most 2 per island
      // (was 3; DECLUTTER).
      // Sprites with people leave them out some of the time.
      // props stand beside the terraces, not on them (a few tries, then give up)
      var pgx = function(m) {
        var x = gx(m);
        for (var t = 0; t < 4 && terr && x > terr[0] - 15 && x < terr[1] + 15; t++) {
          x = gx(m);
        }
        return x;
      };
      var props = [
        [0.18, function() {
          return Deco.scholar(pgx(0.7), gy(), { fig: Math.random() < 0.65, sca: FIG });
        }],
        [0.1, function() {
          return Deco.conversation(pgx(0.7), gy(), { sca: FIG });
        }],
        [0.12, function() {
          // a buffalo stands about as tall as a person (was 0.6x)
          return Deco.buffalo(pgx(0.7), gy(), { fig: Math.random() < 0.5, sca: FIG * normRand(1.3, 1.6) });
        }],
        [0.14, function() {
          var c = "";
          var x0 = pgx(0.7);
          var nd = randChoice([1, 1, 2, 3]);
          var ds = FIG * normRand(0.95, 1.15); // one size per herd
          for (var k = 0; k < nd; k++) {
            c += Deco.deer(x0 + normRand(-40, 40) * FIG * 1.5, gy() + normRand(0, 3), { sca: ds });
          }
          return c;
        }],
        [0.15, function() {
          return Deco.lantern(pgx(0.8), gy(), { sca: FIG });
        }],
        [0.1, function() {
          // a stele stands taller than a person
          return Deco.stele(pgx(0.8), gy(), { sca: FIG * normRand(1.2, 1.5) });
        }],
        [0.07, function() {
          // default 50-70px tall: ~2.5-3x a person
          return Deco.gate(pgx(0.6), gy(), {});
        }],
        [0.03, function() {
          return Deco.cyclist(pgx(0.7), gy(), { sca: FIG * normRand(0.95, 1.15) });
        }],
      ];
      var np = 0;
      for (var i = 0; i < props.length && np < 2; i++) {
        if (Math.random() < props[i][0]) {
          canv += props[i][1]();
          np++;
        }
      }

      return canv;
    };

    this.distMount = function(xoff, yoff, seed, args) {
      var args = args != undefined ? args : {};
      var hei = args.hei != undefined ? args.hei : 300;
      var len = args.len != undefined ? args.len : 2000;
      var seg = args.seg != undefined ? args.seg : 5;

      seed = seed != undefined ? seed : 0;
      var canv = "";
      var span = 10;

      var ptlist = [];

      for (var i = 0; i < len / span / seg; i++) {
        ptlist.push([]);
        for (var j = 0; j < seg + 1; j++) {
          var tran = function(k) {
            return [
              xoff + k * span,
              yoff -
                hei *
                  Noise.noise(k * 0.05, seed) *
                  Math.pow(Math.sin((Math.PI * k) / (len / span)), 0.5),
            ];
          };
          ptlist[ptlist.length - 1].push(tran(i * seg + j));
        }
        for (var j = 0; j < seg / 2 + 1; j++) {
          var tran = function(k) {
            return [
              xoff + k * span,
              yoff +
                24 *
                  Noise.noise(k * 0.05, 2, seed) *
                  Math.pow(Math.sin((Math.PI * k) / (len / span)), 1),
            ];
          };
          ptlist[ptlist.length - 1].unshift(tran(i * seg + j * 2));
        }
      }
      for (var i = 0; i < ptlist.length; i++) {
        var getCol = function(x, y) {
          var c = (Noise.noise(x * 0.02, y * 0.02, yoff) * 55 + 200) | 0;
          return "rgb(" + c + "," + c + "," + c + ")";
        };
        canv += poly(ptlist[i], {
          fil: getCol(...ptlist[i][ptlist[i].length - 1]),
          str: "none",
          wid: 1,
        });

        var T = PolyTools.triangulate(ptlist[i], {
          area: 100,
          convex: true,
          optimize: false,
        });
        for (var k = 0; k < T.length; k++) {
          var m = PolyTools.midPt(T[k]);
          var co = getCol(m[0], m[1]);
          canv += poly(T[k], { fil: co, str: co, wid: 1 });
        }
      }
      return canv;
    };

    this.rock = function(xoff, yoff, seed, args) {
      var args = args != undefined ? args : {};
      var hei = args.hei != undefined ? args.hei : 80;
      var wid = args.wid != undefined ? args.wid : 100;
      var tex = args.tex != undefined ? args.tex : 40;
      var ret = args.ret != undefined ? args.ret : 0;
      var sha = args.sha != undefined ? args.sha : 10;

      seed = seed != undefined ? seed : 0;

      var canv = "";

      var reso = [10, 50];
      var ptlist = [];

      for (var i = 0; i < reso[0]; i++) {
        ptlist.push([]);

        var nslist = [];
        for (var j = 0; j < reso[1]; j++) {
          nslist.push(Noise.noise(i, j * 0.2, seed));
        }
        loopNoise(nslist);

        for (var j = 0; j < reso[1]; j++) {
          var a = (j / reso[1]) * Math.PI * 2 - Math.PI / 2;
          var l =
            (wid * hei) /
            Math.sqrt(
              Math.pow(hei * Math.cos(a), 2) + Math.pow(wid * Math.sin(a), 2),
            );

          /*           var l = Math.sin(a)>0? Math.pow(Math.sin(a),0.1)*wid
                             : - Math.pow(Math.sin(a+Math.PI),0.1)*wid */
          l *= 0.7 + 0.3 * nslist[j];

          var p = 1 - i / reso[0];

          var nx = Math.cos(a) * l * p;
          var ny = -Math.sin(a) * l * p;

          if (Math.PI < a || a < 0) {
            ny *= 0.2;
          }

          ny += hei * (i / reso[0]) * 0.2;

          ptlist[ptlist.length - 1].push([nx, ny]);
        }
      }

      //WHITE BG
      canv += poly(ptlist[0].concat([[0, 0]]), {
        xof: xoff,
        yof: yoff,
        fil: "white",
        str: "none",
      });
      //OUTLINE
      canv += stroke(
        ptlist[0].map(function(x) {
          return [x[0] + xoff, x[1] + yoff];
        }),
        { col: "rgba(100,100,100,0.3)", noi: 1, wid: 3 },
      );
      canv += texture(ptlist, {
        xof: xoff,
        yof: yoff,
        tex: tex,
        wid: 3,
        sha: sha,
        col: function(x) {
          return (
            "rgba(180,180,180," + (0.3 + Math.random() * 0.3).toFixed(3) + ")"
          );
        },
        dis: function() {
          if (Math.random() > 0.5) {
            return 0.15 + 0.15 * Math.random();
          } else {
            return 0.85 - 0.15 * Math.random();
          }
        },
      });

      for (var i = 0; i < reso[0]; i++) {
        //canv += poly(ptlist[i],{xof:xoff,yof:yoff,fil:"none",str:"red",wid:2})
      }
      return canv;
    };
  }();

  var Arch = new function() {
    var flip = function(ptlist, axis) {
      axis = axis == undefined ? 0 : axis;
      for (var i = 0; i < ptlist.length; i++) {
        if (ptlist[i].length > 0) {
          if (typeof ptlist[i][0] == "object") {
            for (var j = 0; j < ptlist[i].length; j++) {
              ptlist[i][j][0] = axis - (ptlist[i][j][0] - axis);
            }
          } else {
            ptlist[i][0] = axis - (ptlist[i][0] - axis);
          }
        }
      }
      return ptlist;
    };

    var hut = function(xoff, yoff, args) {
      var args = args != undefined ? args : {};
      var hei = args.hei != undefined ? args.hei : 40;
      var wid = args.wid != undefined ? args.wid : 180;
      var tex = args.tex != undefined ? args.tex : 300;

      var reso = [10, 10];
      var ptlist = [];

      for (var i = 0; i < reso[0]; i++) {
        ptlist.push([]);
        var heir = hei + hei * 0.2 * Math.random();
        for (var j = 0; j < reso[1]; j++) {
          var nx =
            wid * (i / (reso[0] - 1) - 0.5) * Math.pow(j / (reso[1] - 1), 0.7);
          var ny = heir * (j / (reso[1] - 1));
          ptlist[ptlist.length - 1].push([nx, ny]);
        }
      }
      var canv = "";
      canv += poly(
        ptlist[0]
          .slice(0, -1)
          .concat(ptlist[ptlist.length - 1].slice(0, -1).reverse()),
        { xof: xoff, yof: yoff, fil: "white", str: "none" },
      );
      canv += poly(ptlist[0], {
        xof: xoff,
        yof: yoff,
        fil: "none",
        str: "rgba(100,100,100,0.3)",
        wid: 2,
      });
      canv += poly(ptlist[ptlist.length - 1], {
        xof: xoff,
        yof: yoff,
        fil: "none",
        str: "rgba(100,100,100,0.3)",
        wid: 2,
      });

      canv += texture(ptlist, {
        xof: xoff,
        yof: yoff,
        tex: tex,
        wid: 1,
        len: 0.25,
        col: function(x) {
          return (
            "rgba(120,120,120," + (0.3 + Math.random() * 0.3).toFixed(3) + ")"
          );
        },
        dis: function() {
          return wtrand(a => a * a);
        },
        noi: function(x) {
          return 5;
        },
      });

      for (var i = 0; i < reso[0]; i++) {
        //canv += poly(ptlist[i],{xof:xoff,yof:yoff,fil:"none",str:"red",wid:2})
      }

      return canv;
    };

    var box = function(xoff, yoff, args) {
      var args = args != undefined ? args : {};
      var hei = args.hei != undefined ? args.hei : 20;
      var wid = args.wid != undefined ? args.wid : 120;
      var rot = args.rot != undefined ? args.rot : 0.7;
      var per = args.per != undefined ? args.per : 4;
      var tra = args.tra != undefined ? args.tra : true;
      var bot = args.bot != undefined ? args.bot : true;
      var wei = args.wei != undefined ? args.wei : 3;
      var dec =
        args.dec != undefined
          ? args.dec
          : function(a) {
              return [];
            };

      var mid = -wid * 0.5 + wid * rot;
      var bmid = -wid * 0.5 + wid * (1 - rot);
      var ptlist = [];
      ptlist.push(div([[-wid * 0.5, -hei], [-wid * 0.5, 0]], 5));
      ptlist.push(div([[wid * 0.5, -hei], [wid * 0.5, 0]], 5));
      if (bot) {
        ptlist.push(div([[-wid * 0.5, 0], [mid, per]], 5));
        ptlist.push(div([[wid * 0.5, 0], [mid, per]], 5));
      }
      ptlist.push(div([[mid, -hei], [mid, per]], 5));
      if (tra) {
        if (bot) {
          ptlist.push(div([[-wid * 0.5, 0], [bmid, -per]], 5));
          ptlist.push(div([[wid * 0.5, 0], [bmid, -per]], 5));
        }
        ptlist.push(div([[bmid, -hei], [bmid, -per]], 5));
      }

      var surf = (rot < 0.5) * 2 - 1;
      ptlist = ptlist.concat(
        dec({
          pul: [surf * wid * 0.5, -hei],
          pur: [mid, -hei + per],
          pdl: [surf * wid * 0.5, 0],
          pdr: [mid, per],
        }),
      );

      var polist = [
        [-wid * 0.5, -hei],
        [wid * 0.5, -hei],
        [wid * 0.5, 0],
        [mid, per],
        [-wid * 0.5, 0],
      ];

      var canv = "";
      if (!tra) {
        canv += poly(polist, {
          xof: xoff,
          yof: yoff,
          str: "none",
          fil: "white",
        });
      }

      for (var i = 0; i < ptlist.length; i++) {
        canv += stroke(
          ptlist[i].map(function(x) {
            return [x[0] + xoff, x[1] + yoff];
          }),
          {
            col: "rgba(100,100,100,0.4)",
            noi: 1,
            wid: wei,
            fun: function(x) {
              return 1;
            },
          },
        );
      }
      return canv;
    };

    var deco = function(style, args) {
      var args = args != undefined ? args : {};
      var pul = args.pul != undefined ? args.pul : [0, 0];
      var pur = args.pur != undefined ? args.pur : [0, 100];
      var pdl = args.pdl != undefined ? args.pdl : [100, 0];
      var pdr = args.pdr != undefined ? args.pdr : [100, 100];
      var hsp = args.hsp != undefined ? args.hsp : [1, 3];
      var vsp = args.vsp != undefined ? args.vsp : [1, 2];

      var plist = [];
      var dl = div([pul, pdl], vsp[1]);
      var dr = div([pur, pdr], vsp[1]);
      var du = div([pul, pur], hsp[1]);
      var dd = div([pdl, pdr], hsp[1]);

      if (style == 1) {
        //-| |-
        var mlu = du[hsp[0]];
        var mru = du[du.length - 1 - hsp[0]];
        var mld = dd[hsp[0]];
        var mrd = dd[du.length - 1 - hsp[0]];

        for (var i = vsp[0]; i < dl.length - vsp[0]; i += vsp[0]) {
          var mml = div([mlu, mld], vsp[1])[i];
          var mmr = div([mru, mrd], vsp[1])[i];
          var ml = dl[i];
          var mr = dr[i];
          plist.push(div([mml, ml], 5));
          plist.push(div([mmr, mr], 5));
        }
        plist.push(div([mlu, mld], 5));
        plist.push(div([mru, mrd], 5));
      } else if (style == 2) {
        //||||

        for (var i = hsp[0]; i < du.length - hsp[0]; i += hsp[0]) {
          var mu = du[i];
          var md = dd[i];
          plist.push(div([mu, md], 5));
        }
      } else if (style == 3) {
        //|##|
        var mlu = du[hsp[0]];
        var mru = du[du.length - 1 - hsp[0]];
        var mld = dd[hsp[0]];
        var mrd = dd[du.length - 1 - hsp[0]];

        for (var i = vsp[0]; i < dl.length - vsp[0]; i += vsp[0]) {
          var mml = div([mlu, mld], vsp[1])[i];
          var mmr = div([mru, mrd], vsp[1])[i];
          var mmu = div([mlu, mru], vsp[1])[i];
          var mmd = div([mld, mrd], vsp[1])[i];

          var ml = dl[i];
          var mr = dr[i];
          plist.push(div([mml, mmr], 5));
          plist.push(div([mmu, mmd], 5));
        }
        plist.push(div([mlu, mld], 5));
        plist.push(div([mru, mrd], 5));
      }
      return plist;
    };

    var rail = function(xoff, yoff, seed, args) {
      var args = args != undefined ? args : {};
      var hei = args.hei != undefined ? args.hei : 20;
      var wid = args.wid != undefined ? args.wid : 180;
      var rot = args.rot != undefined ? args.rot : 0.7;
      var per = args.per != undefined ? args.per : 4;
      var seg = args.seg != undefined ? args.seg : 4;
      var wei = args.wei != undefined ? args.wei : 1;
      var tra = args.tra != undefined ? args.tra : true;
      var fro = args.fro != undefined ? args.fro : true;

      seed = seed != undefined ? seed : 0;

      var mid = -wid * 0.5 + wid * rot;
      var bmid = -wid * 0.5 + wid * (1 - rot);
      var ptlist = [];

      if (fro) {
        ptlist.push(div([[-wid * 0.5, 0], [mid, per]], seg));
        ptlist.push(div([[mid, per], [wid * 0.5, 0]], seg));
      }
      if (tra) {
        ptlist.push(div([[-wid * 0.5, 0], [bmid, -per]], seg));
        ptlist.push(div([[bmid, -per], [wid * 0.5, 0]], seg));
      }
      if (fro) {
        ptlist.push(div([[-wid * 0.5, -hei], [mid, -hei + per]], seg));
        ptlist.push(div([[mid, -hei + per], [wid * 0.5, -hei]], seg));
      }
      if (tra) {
        ptlist.push(div([[-wid * 0.5, -hei], [bmid, -hei - per]], seg));
        ptlist.push(div([[bmid, -hei - per], [wid * 0.5, -hei]], seg));
      }
      if (tra) {
        var open = Math.floor(Math.random() * ptlist.length);
        ptlist[open] = ptlist[open].slice(0, -1);
        ptlist[(open + ptlist.length) % ptlist.length] = ptlist[
          (open + ptlist.length) % ptlist.length
        ].slice(0, -1);
      }
      var canv = "";

      for (var i = 0; i < ptlist.length / 2; i++) {
        for (var j = 0; j < ptlist[i].length; j++) {
          //ptlist.push(div([ptlist[i][j],ptlist[4+i][j]],2))
          ptlist[i][j][1] += (Noise.noise(i, j * 0.5, seed) - 0.5) * hei;
          ptlist[(ptlist.length / 2 + i) % ptlist.length][
            j % ptlist[(ptlist.length / 2 + i) % ptlist.length].length
          ][1] += (Noise.noise(i + 0.5, j * 0.5, seed) - 0.5) * hei;
          var ln = div(
            [
              ptlist[i][j],
              ptlist[(ptlist.length / 2 + i) % ptlist.length][
                j % ptlist[(ptlist.length / 2 + i) % ptlist.length].length
              ],
            ],
            2,
          );
          ln[0][0] += (Math.random() - 0.5) * hei * 0.5;
          canv += poly(ln, {
            xof: xoff,
            yof: yoff,
            fil: "none",
            str: "rgba(100,100,100,0.5)",
            wid: 2,
          });
        }
      }

      for (var i = 0; i < ptlist.length; i++) {
        canv += stroke(
          ptlist[i].map(function(x) {
            return [x[0] + xoff, x[1] + yoff];
          }),
          {
            col: "rgba(100,100,100,0.5)",
            noi: 0.5,
            wid: wei,
            fun: function(x) {
              return 1;
            },
          },
        );
      }
      return canv;
    };

    var roof = function(xoff, yoff, args) {
      var args = args != undefined ? args : {};
      var hei = args.hei != undefined ? args.hei : 20;
      var wid = args.wid != undefined ? args.wid : 120;
      var rot = args.rot != undefined ? args.rot : 0.7;
      var per = args.per != undefined ? args.per : 4;
      var cor = args.cor != undefined ? args.cor : 5;
      var wei = args.wei != undefined ? args.wei : 3;
      var pla = args.pla != undefined ? args.pla : [0, ""];

      var opf = function(ptlist) {
        if (rot < 0.5) {
          return flip(ptlist);
        } else {
          return ptlist;
        }
      };
      var rrot = rot < 0.5 ? 1 - rot : rot;

      var mid = -wid * 0.5 + wid * rrot;
      var bmid = -wid * 0.5 + wid * (1 - rrot);
      var quat = (mid + wid * 0.5) * 0.5 - mid;

      var ptlist = [];
      ptlist.push(
        div(
          opf([
            [-wid * 0.5 + quat, -hei - per / 2],
            [-wid * 0.5 + quat * 0.5, -hei / 2 - per / 4],
            [-wid * 0.5 - cor, 0],
          ]),
          5,
        ),
      );
      ptlist.push(
        div(
          opf([
            [mid + quat, -hei],
            [(mid + quat + wid * 0.5) / 2, -hei / 2],
            [wid * 0.5 + cor, 0],
          ]),
          5,
        ),
      );
      ptlist.push(
        div(
          opf([
            [mid + quat, -hei],
            [mid + quat / 2, -hei / 2 + per / 2],
            [mid + cor, per],
          ]),
          5,
        ),
      );

      ptlist.push(div(opf([[-wid * 0.5 - cor, 0], [mid + cor, per]]), 5));
      ptlist.push(div(opf([[wid * 0.5 + cor, 0], [mid + cor, per]]), 5));

      ptlist.push(
        div(opf([[-wid * 0.5 + quat, -hei - per / 2], [mid + quat, -hei]]), 5),
      );

      var canv = "";

      var polist = opf([
        [-wid * 0.5, 0],
        [-wid * 0.5 + quat, -hei - per / 2],
        [mid + quat, -hei],
        [wid * 0.5, 0],
        [mid, per],
      ]);
      canv += poly(polist, { xof: xoff, yof: yoff, str: "none", fil: "white" });

      for (var i = 0; i < ptlist.length; i++) {
        canv += stroke(
          ptlist[i].map(function(x) {
            return [x[0] + xoff, x[1] + yoff];
          }),
          {
            col: "rgba(100,100,100,0.4)",
            noi: 1,
            wid: wei,
            fun: function(x) {
              return 1;
            },
          },
        );
      }

      if (pla[0] == 1) {
        var pp = opf([
          [mid + quat / 2, -hei / 2 + per / 2],
          [-wid * 0.5 + quat * 0.5, -hei / 2 - per / 4],
        ]);
        if (pp[0][0] > pp[1][0]) {
          pp = [pp[1], pp[0]];
        }
        var mp = PolyTools.midPt(pp);
        var a = Math.atan2(pp[1][1] - pp[0][1], pp[1][0] - pp[0][0]);
        var adeg = (a * 180) / Math.PI;
        canv +=
          "<text font-size='" +
          hei * 0.6 +
          "' font-family='Verdana'" +
          " style='fill:rgba(100,100,100,0.9)'" +
          " text-anchor='middle' transform='translate(" +
          (mp[0] + xoff) +
          "," +
          (mp[1] + yoff) +
          ") rotate(" +
          adeg +
          ")'>" +
          pla[1] +
          "</text>";
      }
      return canv;
    };

    var pagroof = function(xoff, yoff, args) {
      var args = args != undefined ? args : {};
      var hei = args.hei != undefined ? args.hei : 20;
      var wid = args.wid != undefined ? args.wid : 120;
      var rot = args.rot != undefined ? args.rot : 0.7;
      var per = args.per != undefined ? args.per : 4;
      var cor = args.cor != undefined ? args.cor : 10;
      var sid = args.sid != undefined ? args.sid : 4;
      var wei = args.wei != undefined ? args.wei : 3;

      var ptlist = [];
      var polist = [[0, -hei]];
      var canv = "";
      for (var i = 0; i < sid; i++) {
        var fx = wid * ((i * 1.0) / (sid - 1) - 0.5);
        var fy = per * (1 - Math.abs((i * 1.0) / (sid - 1) - 0.5) * 2);
        var fxx = (wid + cor) * ((i * 1.0) / (sid - 1) - 0.5);
        if (i > 0) {
          ptlist.push([ptlist[ptlist.length - 1][2], [fxx, fy]]);
        }
        ptlist.push([[0, -hei], [fx * 0.5, (-hei + fy) * 0.5], [fxx, fy]]);
        polist.push([fxx, fy]);
      }

      canv += poly(polist, { xof: xoff, yof: yoff, str: "none", fil: "white" });
      for (var i = 0; i < ptlist.length; i++) {
        canv += stroke(
          div(ptlist[i], 5).map(function(x) {
            return [x[0] + xoff, x[1] + yoff];
          }),
          {
            col: "rgba(100,100,100,0.4)",
            noi: 1,
            wid: wei,
            fun: function(x) {
              return 1;
            },
          },
        );
      }

      return canv;
    };

    this.arch01 = function(xoff, yoff, seed, args) {
      var args = args != undefined ? args : {};
      var hei = args.hei != undefined ? args.hei : 70;
      var wid = args.wid != undefined ? args.wid : 180;
      var rot = args.rot != undefined ? args.rot : 0.7;
      var per = args.per != undefined ? args.per : 5;

      seed = seed != undefined ? seed : 0;

      var p = 0.4 + Math.random() * 0.2;
      var h0 = hei * p;
      var h1 = hei * (1 - p);

      var canv = "";
      canv += hut(xoff, yoff - hei, { hei: h0, wid: wid });
      canv += box(xoff, yoff, {
        hei: h1,
        wid: (wid * 2) / 3,
        per: per,
        bot: false,
      });

      canv += rail(xoff, yoff, seed, {
        tra: true,
        fro: false,
        hei: 10,
        wid: wid,
        per: per * 2,
        seg: (3 + Math.random() * 3) | 0,
      });

      var mcnt = randChoice([0, 1, 1, 2]);
      if (mcnt == 1) {
        canv += Man.man(xoff + normRand(-wid / 3, wid / 3), yoff, {
          fli: randChoice([true, false]),
          sca: 0.5 * FIG, // SCALE: same person size as outdoors (was 0.42: 47px)
        });
      } else if (mcnt == 2) {
        canv += Man.man(xoff + normRand(-wid / 4, -wid / 5), yoff, {
          fli: false,
          sca: 0.5 * FIG, // SCALE: same person size as outdoors (was 0.42: 47px)
        });
        canv += Man.man(xoff + normRand(wid / 5, wid / 4), yoff, {
          fli: true,
          sca: 0.5 * FIG, // SCALE: same person size as outdoors (was 0.42: 47px)
        });
      }
      canv += rail(xoff, yoff, seed, {
        tra: false,
        fro: true,
        hei: 10,
        wid: wid,
        per: per * 2,
        seg: (3 + Math.random() * 3) | 0,
      });

      return canv;
    };

    this.arch02 = function(xoff, yoff, seed, args) {
      var args = args != undefined ? args : {};
      var hei = args.hei != undefined ? args.hei : 10;
      var wid = args.wid != undefined ? args.wid : 50;
      var rot = args.rot != undefined ? args.rot : 0.3;
      var per = args.per != undefined ? args.per : 5;
      var sto = args.sto != undefined ? args.sto : 3;
      var sty = args.sty != undefined ? args.sty : 1;
      var rai = args.rai != undefined ? args.rai : false;

      seed = seed != undefined ? seed : 0;
      var canv = "";

      var hoff = 0;
      for (var i = 0; i < sto; i++) {
        canv += box(xoff, yoff - hoff, {
          tra: false,
          hei: hei,
          wid: wid * Math.pow(0.85, i),
          rot: rot,
          wei: 1.5,
          per: per,
          dec: function(a) {
            return deco(
              sty,
              Object.assign({}, a, {
                hsp: [[], [1, 5], [1, 5], [1, 4]][sty],
                vsp: [[], [1, 2], [1, 2], [1, 3]][sty],
              }),
            );
          },
        });
        canv += rai
          ? rail(xoff, yoff - hoff, i * 0.2, {
              wid: wid * Math.pow(0.85, i) * 1.1,
              hei: hei / 2,
              per: per,
              rot: rot,
              wei: 0.5,
              tra: false,
            })
          : [];
        canv += roof(xoff, yoff - hoff - hei, {
          hei: hei,
          wid: wid * Math.pow(0.9, i),
          rot: rot,
          wei: 1.5,
          per: per,
        });

        hoff += hei * 1.5;
      }
      return canv;
    };
    this.arch03 = function(xoff, yoff, seed, args) {
      var args = args != undefined ? args : {};
      var hei = args.hei != undefined ? args.hei : 10;
      var wid = args.wid != undefined ? args.wid : 50;
      var rot = args.rot != undefined ? args.rot : 0.7;
      var per = args.per != undefined ? args.per : 5;
      var sto = args.sto != undefined ? args.sto : 7;

      seed = seed != undefined ? seed : 0;
      var canv = "";

      var hoff = 0;
      for (var i = 0; i < sto; i++) {
        canv += box(xoff, yoff - hoff, {
          tra: false,
          hei: hei,
          wid: wid * Math.pow(0.85, i),
          rot: rot,
          wei: 1.5,
          per: per / 2,
          dec: function(a) {
            return deco(1, Object.assign({}, a, { hsp: [1, 4], vsp: [1, 2] }));
          },
        });
        canv += rail(xoff, yoff - hoff, i * 0.2, {
          seg: 5,
          wid: wid * Math.pow(0.85, i) * 1.1,
          hei: hei / 2,
          per: per / 2,
          rot: rot,
          wei: 0.5,
          tra: false,
        });
        canv += pagroof(xoff, yoff - hoff - hei, {
          hei: hei * 1.5,
          wid: wid * Math.pow(0.9, i),
          rot: rot,
          wei: 1.5,
          per: per,
        });
        hoff += hei * 1.5;
      }
      return canv;
    };
    this.arch04 = function(xoff, yoff, seed, args) {
      var args = args != undefined ? args : {};
      var hei = args.hei != undefined ? args.hei : 15;
      var wid = args.wid != undefined ? args.wid : 30;
      var rot = args.rot != undefined ? args.rot : 0.7;
      var per = args.per != undefined ? args.per : 5;
      var sto = args.sto != undefined ? args.sto : 2;

      seed = seed != undefined ? seed : 0;
      var canv = "";

      var hoff = 0;
      for (var i = 0; i < sto; i++) {
        canv += box(xoff, yoff - hoff, {
          tra: true,
          hei: hei,
          wid: wid * Math.pow(0.85, i),
          rot: rot,
          wei: 1.5,
          per: per / 2,
          dec: function(a) {
            return [];
          },
        });
        canv += rail(xoff, yoff - hoff, i * 0.2, {
          seg: 3,
          wid: wid * Math.pow(0.85, i) * 1.2,
          hei: hei / 3,
          per: per / 2,
          rot: rot,
          wei: 0.5,
          tra: true,
        });
        canv += pagroof(xoff, yoff - hoff - hei, {
          hei: hei * 1,
          wid: wid * Math.pow(0.9, i),
          rot: rot,
          wei: 1.5,
          per: per,
        });
        hoff += hei * 1.2;
      }
      return canv;
    };

    this.boat01 = function(xoff, yoff, seed, args) {
      var args = args != undefined ? args : {};
      var len = args.len != undefined ? args.len : 120;
      var sca = args.sca != undefined ? args.sca : 1;
      var fli = args.fli != undefined ? args.fli : false;
      var canv = "";

      var dir = fli ? -1 : 1;
      canv += Man.man(xoff + 20 * sca * dir, yoff, {
        ite: Man.stick01,
        hat: Man.hat02,
        sca: 0.5 * sca,
        fli: !fli,
        len: [0, 30, 20, 30, 10, 30, 30, 30, 30],
      });

      var plist1 = [];
      var plist2 = [];
      var fun1 = function(x) {
        return Math.pow(Math.sin(x * Math.PI), 0.5) * 7 * sca;
      };
      var fun2 = function(x) {
        return Math.pow(Math.sin(x * Math.PI), 0.5) * 10 * sca;
      };
      for (var i = 0; i < len * sca; i += 5 * sca) {
        // (was fun(i / len): with sca < 1 the curve stopped early, leaving a
        // blunt stern)
        plist1.push([i * dir, fun1(i / (len * sca))]);
        plist2.push([i * dir, fun2(i / (len * sca))]);
      }
      var plist = plist1.concat(plist2.reverse());
      canv += poly(plist, { xof: xoff, yof: yoff, fil: "white" });
      canv += stroke(plist.map(v => [xoff + v[0], yoff + v[1]]), {
        wid: 1,
        fun: function(x) {
          return Math.sin(x * Math.PI * 2);
        },
        col: "rgba(100,100,100,0.4)",
      });

      return canv;
    };
  }();

  var Man = new function() {
    var expand = function(ptlist, wfun) {
      vtxlist0 = [];
      vtxlist1 = [];
      vtxlist = [];
      var n0 = Math.random() * 10;
      for (var i = 1; i < ptlist.length - 1; i++) {
        var w = wfun(i / ptlist.length);
        var a1 = Math.atan2(
          ptlist[i][1] - ptlist[i - 1][1],
          ptlist[i][0] - ptlist[i - 1][0],
        );
        var a2 = Math.atan2(
          ptlist[i][1] - ptlist[i + 1][1],
          ptlist[i][0] - ptlist[i + 1][0],
        );
        var a = (a1 + a2) / 2;
        if (a < a2) {
          a += Math.PI;
        }
        vtxlist0.push([
          ptlist[i][0] + w * Math.cos(a),
          ptlist[i][1] + w * Math.sin(a),
        ]);
        vtxlist1.push([
          ptlist[i][0] - w * Math.cos(a),
          ptlist[i][1] - w * Math.sin(a),
        ]);
      }
      var l = ptlist.length - 1;
      var a0 =
        Math.atan2(ptlist[1][1] - ptlist[0][1], ptlist[1][0] - ptlist[0][0]) -
        Math.PI / 2;
      var a1 =
        Math.atan2(
          ptlist[l][1] - ptlist[l - 1][1],
          ptlist[l][0] - ptlist[l - 1][0],
        ) -
        Math.PI / 2;
      var w0 = wfun(0);
      var w1 = wfun(1);
      vtxlist0.unshift([
        ptlist[0][0] + w0 * Math.cos(a0),
        ptlist[0][1] + w0 * Math.sin(a0),
      ]);
      vtxlist1.unshift([
        ptlist[0][0] - w0 * Math.cos(a0),
        ptlist[0][1] - w0 * Math.sin(a0),
      ]);
      vtxlist0.push([
        ptlist[l][0] + w1 * Math.cos(a1),
        ptlist[l][1] + w1 * Math.sin(a1),
      ]);
      vtxlist1.push([
        ptlist[l][0] - w1 * Math.cos(a1),
        ptlist[l][1] - w1 * Math.sin(a1),
      ]);
      return [vtxlist0, vtxlist1];
    };

    var tranpoly = function(p0, p1, ptlist) {
      var plist = ptlist.map(function(v) {
        return [-v[0], v[1]];
      });
      var ang = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]) - Math.PI / 2;
      var scl = distance(p0, p1);
      var qlist = plist.map(function(v) {
        var d = distance(v, [0, 0]);
        var a = Math.atan2(v[1], v[0]);
        return [
          p0[0] + d * scl * Math.cos(ang + a),
          p0[1] + d * scl * Math.sin(ang + a),
        ];
      });
      return qlist;
    };
    var flipper = function(plist) {
      return plist.map(function(v) {
        return [-v[0], v[1]];
      });
    };

    this.hat01 = function(p0, p1, args) {
      var args = args != undefined ? args : {};
      var fli = args.fli != undefined ? args.fli : false;

      var canv = "";
      var seed = Math.random();
      var f = fli
        ? flipper
        : function(x) {
            return x;
          };
      //var plist = [[-0.5,0.5],[0.5,0.5],[0.5,1],[-0.5,2]]
      canv += poly(
        tranpoly(
          p0,
          p1,
          f([
            [-0.3, 0.5],
            [0.3, 0.8],
            [0.2, 1],
            [0, 1.1],
            [-0.3, 1.15],
            [-0.55, 1],
            [-0.65, 0.5],
          ]),
        ),
        { fil: "rgba(100,100,100,0.8)" },
      );

      var qlist1 = [];
      for (var i = 0; i < 10; i++) {
        qlist1.push([
          -0.3 - Noise.noise(i * 0.2, seed) * i * 0.1,
          0.5 - i * 0.3,
        ]);
      }
      canv += poly(tranpoly(p0, p1, f(qlist1)), {
        str: "rgba(100,100,100,0.8)",
        wid: 1,
      });

      return canv;
    };

    this.hat02 = function(p0, p1, args) {
      var args = args != undefined ? args : {};
      var fli = args.fli != undefined ? args.fli : false;

      var canv = "";
      var seed = Math.random();

      var f = fli
        ? flipper
        : function(x) {
            return x;
          };
      // canv += poly(tranpoly(p0,p1,[
      //   [-0.3,0.6],[-0.15,1.0],[0,1.1],[0.15,1.0],[0.3,0.6]
      //   ]),{fil:"white",str:"rgba(130,130,130,0.8)",wid:1})
      canv += poly(
        tranpoly(
          p0,
          p1,
          f([
            [-0.3, 0.5],
            [-1.1, 0.5],
            [-1.2, 0.6],
            [-1.1, 0.7],
            [-0.3, 0.8],
            [0.3, 0.8],
            [1.0, 0.7],
            [1.3, 0.6],
            [1.2, 0.5],
            [0.3, 0.5],
          ]),
        ),
        { fil: "rgba(100,100,100,0.8)" },
      );
      return canv;
    };

    this.stick01 = function(p0, p1, args) {
      var args = args != undefined ? args : {};
      var fli = args.fli != undefined ? args.fli : false;

      var canv = "";
      var seed = Math.random();
      var f = fli
        ? flipper
        : function(x) {
            return x;
          };

      var qlist1 = [];
      var l = 12;
      for (var i = 0; i < l; i++) {
        qlist1.push([
          -Noise.noise(i * 0.1, seed) * 0.1 * Math.sin((i / l) * Math.PI) * 5,
          0 + i * 0.3,
        ]);
      }
      canv += poly(tranpoly(p0, p1, f(qlist1)), {
        str: "rgba(100,100,100,0.5)",
        wid: 1,
      });

      return canv;
    };

    //      2
    //    1/
    // 7/  | \_ 6
    // 8| 0 \ 5
    //      /3
    //     4

    this.man = function(xoff, yoff, args) {
      var args = args != undefined ? args : {};
      var sca = args.sca != undefined ? args.sca : 0.5;
      var hat = args.hat != undefined ? args.hat : Man.hat01;
      var ite =
        args.ite != undefined
          ? args.ite
          : function() {
              return "";
            };
      var fli = args.fli != undefined ? args.fli : true;
      var ang =
        args.ang != undefined
          ? args.ang
          : [
              0,
              -Math.PI / 2,
              normRand(0, 0),
              (Math.PI / 4) * Math.random(),
              ((Math.PI * 3) / 4) * Math.random(),
              (Math.PI * 3) / 4,
              -Math.PI / 4,
              (-Math.PI * 3) / 4 - (Math.PI / 4) * Math.random(),
              -Math.PI / 4,
            ];
      var len =
        args.len != undefined ? args.len : [0, 30, 20, 30, 30, 30, 30, 30, 30];

      len = len.map(function(v) {
        return v * sca;
      });
      var canv = "";
      var sct = {
        0: { 1: { 2: {}, 5: { 6: {} }, 7: { 8: {} } }, 3: { 4: {} } },
      };
      var toGlobal = function(v) {
        return [(fli ? -1 : 1) * v[0] + xoff, v[1] + yoff];
      };

      function gpar(sct, ind) {
        var keys = Object.keys(sct);
        for (var i = 0; i < keys.length; i++) {
          if (keys[i] == ind) {
            return [ind];
          } else {
            var r = gpar(sct[keys[i]], ind);
            if (r != false) {
              return [parseFloat(keys[i])].concat(r);
            }
          }
        }
        return false;
      }
      function grot(sct, ind) {
        var par = gpar(sct, ind);
        var rot = 0;
        for (var i = 0; i < par.length; i++) {
          rot += ang[par[i]];
        }
        return rot;
      }
      function gpos(sct, ind) {
        var par = gpar(sct, ind);
        var pos = [0, 0];
        for (var i = 0; i < par.length; i++) {
          var a = grot(sct, par[i]);
          pos[0] += len[par[i]] * Math.cos(a);
          pos[1] += len[par[i]] * Math.sin(a);
        }
        return pos;
      }

      var pts = [];
      for (var i = 0; i < ang.length; i++) {
        pts.push(gpos(sct, i));
      }
      yoff -= pts[4][1];

      for (var i = 1; i < pts.length; i++) {
        var par = gpar(sct, i);
        var p0 = gpos(sct, par[par.length - 2]);
        var s = div([p0, pts[i]], 10);
        //canv += stroke(s.map(toGlobal))
      }

      var cloth = function(plist, fun) {
        var canv = "";
        var tlist = bezmh(plist, 2);
        var [tlist1, tlist2] = expand(tlist, fun);
        canv += poly(tlist1.concat(tlist2.reverse()).map(toGlobal), {
          fil: "white",
        });
        canv += stroke(tlist1.map(toGlobal), {
          wid: 1,
          col: "rgba(100,100,100,0.5)",
        });
        canv += stroke(tlist2.map(toGlobal), {
          wid: 1,
          col: "rgba(100,100,100,0.6)",
        });

        return canv;
      };

      var fsleeve = function(x) {
        return (
          sca *
          8 *
          (Math.sin(0.5 * x * Math.PI) * Math.pow(Math.sin(x * Math.PI), 0.1) +
            (1 - x) * 0.4)
        );
      };
      var fbody = function(x) {
        return (
          sca *
          11 *
          (Math.sin(0.5 * x * Math.PI) * Math.pow(Math.sin(x * Math.PI), 0.1) +
            (1 - x) * 0.5)
        );
      };
      var fhead = function(x) {
        return sca * 7 * Math.pow(0.25 - Math.pow(x - 0.5, 2), 0.3);
      };

      canv += ite(toGlobal(pts[8]), toGlobal(pts[6]), { fli: fli });

      canv += cloth([pts[1], pts[7], pts[8]], fsleeve);
      canv += cloth([pts[1], pts[0], pts[3], pts[4]], fbody);
      canv += cloth([pts[1], pts[5], pts[6]], fsleeve);
      canv += cloth([pts[1], pts[2]], fhead);

      var hlist = bezmh([pts[1], pts[2]], 2);
      var [hlist1, hlist2] = expand(hlist, fhead);
      hlist1.splice(0, Math.floor(hlist1.length * 0.1));
      hlist2.splice(0, Math.floor(hlist2.length * 0.95));
      canv += poly(hlist1.concat(hlist2.reverse()).map(toGlobal), {
        fil: "rgba(100,100,100,0.6)",
      });

      canv += hat(toGlobal(pts[1]), toGlobal(pts[2]), { fli: fli });

      return canv;
    };
  }();

  // ==== DECO =================================================================
  // Extra scenery for this fork: sky, water, island and mountain sprites plus
  // people and animals. Each Deco.xxx(x, y, args) returns an SVG string; (x, y)
  // is where it meets the ground or water. Args left out are picked at random.
  // The Sprites section of index.html shows each one.
  // Placement lives in mountplanner, chunkloader, Mount.mountain and flatDec.
  var Deco = new function() {
    var D = this;

    // ---- shared helpers ------------------------------------------------------
    var ink = function(a) {
      return "rgba(100,100,100," + a.toFixed(3) + ")";
    };
    // pick args with defaults
    var A = function(args, defs) {
      var o = {};
      for (var k in defs) {
        o[k] = args && args[k] != undefined ? args[k] : defs[k];
      }
      return o;
    };
    var flip = function() {
      return randChoice([true, false]);
    };
    // tapered ink line through pts
    var line = function(pts, wid, a, extra) {
      return stroke(
        pts,
        Object.assign({ wid: wid, col: ink(a), noi: 0.5, out: 0 }, extra || {}),
      );
    };
    var even = function() {
      return 1;
    };
    var seg = function(p0, p1, n) {
      return div([p0, p1], n || 5);
    };
    // quadratic bezier sampled into n+1 points
    var qb = function(p0, p1, p2, n) {
      n = n || 8;
      var r = [];
      for (var i = 0; i <= n; i++) {
        var t = i / n;
        r.push([
          (1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
          (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1],
        ]);
      }
      return r;
    };
    var ellipse = function(cx, cy, rx, ry, n, a0, a1) {
      n = n || 40;
      a0 = a0 == undefined ? 0 : a0;
      a1 = a1 == undefined ? Math.PI * 2 : a1;
      var r = [];
      for (var i = 0; i <= n; i++) {
        var a = a0 + ((a1 - a0) * i) / n;
        r.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
      }
      return r;
    };
    var rot = function(pts, cx, cy, a) {
      var c = Math.cos(a);
      var s = Math.sin(a);
      return pts.map(function(p) {
        var dx = p[0] - cx;
        var dy = p[1] - cy;
        return [cx + dx * c - dy * s, cy + dx * s + dy * c];
      });
    };
    // white-filled closed shape with an ink outline
    var shape = function(pts, wid, a) {
      var closed = pts.concat([pts[0]]);
      var outline = [];
      for (var i = 0; i < closed.length - 1; i++) {
        outline = outline.concat(seg(closed[i], closed[i + 1], 4));
      }
      return (
        poly(pts, { fil: "white", str: "none" }) +
        line(outline, wid == undefined ? 0.8 : wid, a == undefined ? 0.55 : a, {
          fun: even,
          noi: 0.3,
        })
      );
    };
    var rect = function(cx, by, w, h) {
      return [
        [cx - w / 2, by],
        [cx + w / 2, by],
        [cx + w / 2, by - h],
        [cx - w / 2, by - h],
      ];
    };
    // blob outline points, white fill + ink edge
    var body = function(bx, by, len, wid, ang, a) {
      var pts = blob(bx, by, { len: len, wid: wid, ang: ang, ret: 1, noi: 0.3 });
      return (
        poly(pts, { fil: "white", str: "none" }) +
        line(pts, 0.8, a == undefined ? 0.55 : a, { fun: even, noi: 0.3 })
      );
    };
    // Man.man joint angles: [root, neck, head, thigh, shin, arm, forearm,
    // arm2, forearm2]. "forward" is +x when fli is false.
    var POSE = {
      seated: function() {
        return [0, -Math.PI / 2, 0, 0.15, Math.PI / 2 - 0.15, (Math.PI * 3) / 4,
          -Math.PI / 4, (-Math.PI * 3) / 4 - 0.2, -Math.PI / 4];
      },
      // arms reaching forward (flute)
      seatedReach: function() {
        return [0, -Math.PI / 2, 0, 0.15, Math.PI / 2 - 0.15, 2.4, -0.7, 2.2,
          -0.5];
      },
      // upright, hands clasped behind the back
      standing: function() {
        return [0, -Math.PI / 2, 0, 1.3, 0.2, 3.6, -0.8, 3.5, -0.6];
      },
      // upright, one hand gesturing forward
      talking: function() {
        return [0, -Math.PI / 2, 0, 1.25, 0.25, normRand(2.6, 2.9),
          normRand(-1.0, -0.5), -2.7, -0.2];
      },
    };

    // ==== SKY =================================================================

    // S1 flock of ink-tick birds.
    // form: "v" | "loose" | "line"; cnt; sca
    this.birds = function(x, y, args) {
      var a = A(args, {
        cnt: 2 + Math.floor(Math.random() * 10),
        sca: normRand(0.8, 1.4),
        form: randChoice(["v", "loose", "line"]),
      });
      var dir = randChoice([-1, 1]);
      var canv = "";
      // loose flock: scattered over an area, never closer than gap
      var spots = [];
      if (a.form == "loose") {
        var aw = (40 + a.cnt * 9) * a.sca;
        var ah = (16 + a.cnt * 3) * a.sca;
        var gap = 15 * a.sca;
        for (var i = 0; i < a.cnt; i++) {
          for (var t = 0; t < 40; t++) {
            var c = [x + normRand(-0.5, 0.5) * aw, y + normRand(-0.5, 0.5) * ah];
            var ok = true;
            for (var k = 0; k < spots.length; k++) {
              if (Math.hypot(c[0] - spots[k][0], c[1] - spots[k][1]) < gap) {
                ok = false;
                break;
              }
            }
            if (ok) {
              spots.push(c);
              break;
            }
          }
        }
      }
      for (var i = 0; i < a.cnt; i++) {
        var bx, by;
        if (a.form == "loose" && !spots[i]) {
          continue;
        }
        if (a.form == "v") {
          var k = Math.ceil(i / 2);
          var s = i % 2 ? 1 : -1;
          bx = x - dir * k * 14 * a.sca + normRand(-2, 2);
          by = y + s * k * 6 * a.sca + k * 2 + normRand(-2, 2);
        } else if (a.form == "line") {
          bx = x - dir * i * 16 * a.sca + normRand(-3, 3);
          by = y + Math.sin(i * 0.9) * 6 * a.sca + i * 2 * a.sca;
        } else {
          bx = spots[i][0];
          by = spots[i][1];
        }
        var sz = a.sca * normRand(6, 10);
        var up = randChoice([1, 1, -0.5]); // wings up, or mid-downbeat
        for (var w = -1; w <= 1; w += 2) {
          canv += line(
            qb(
              [bx, by],
              [bx + w * sz * 0.5, by - sz * 0.7 * up],
              [bx + w * sz, by - sz * 0.15 * up + sz * 0.25],
              6,
            ),
            0.6 * a.sca,
            0.75,
            { noi: 0.2 },
          );
        }
      }
      return canv;
    };

    // S2 band of mist: feathered white layers that hide what's behind.
    // len; hei; lay (layers, more = denser)
    this.mist = function(x, y, args) {
      var a = A(args, {
        len: normRand(300, 700),
        hei: normRand(18, 55),
        lay: 6 + Math.floor(Math.random() * 6),
      });
      var canv = "";
      var n0 = Math.random() * 100;
      var top = [];
      for (var k = 0; k < a.lay; k++) {
        var f = 1 - k / a.lay; // outer (bigger) layers first
        top = [];
        var bot = [];
        for (var i = 0; i <= 40; i++) {
          var u = i / 40;
          var env = Math.pow(Math.sin(u * Math.PI), 0.6);
          var px = x + (u - 0.5) * a.len * (0.6 + 0.4 * f);
          top.push([
            px,
            y - a.hei * f * env * (0.5 + Noise.noise(u * 4, k * 0.3, n0)),
          ]);
          bot.push([
            px,
            y +
              a.hei * 0.3 * f * env * (0.5 + Noise.noise(u * 3, 5 + k * 0.3, n0)),
          ]);
        }
        canv += poly(top.concat(bot.reverse()), {
          fil: "rgba(255,255,255,0.22)",
          str: "none",
        });
      }
      for (var j = 0; j < 2; j++) {
        var s0 = Math.floor(normRand(5, 15));
        var wisp = top.slice(s0, s0 + 15).map(function(v) {
          return [v[0], v[1] - j * 4 - 2];
        });
        canv += line(wisp, 0.6, 0.12);
      }
      return canv;
    };

    // S3 moon; (x, y) = centre.
    // r; phase: "full" | "crescent"
    this.moon = function(x, y, args) {
      var a = A(args, {
        r: normRand(16, 40),
        phase: randChoice(["full", "full", "crescent"]),
      });
      var canv = "";
      for (var k = 12; k >= 1; k--) {
        canv += poly(ellipse(x, y, a.r * (1 + k * 0.06), a.r * (1 + k * 0.06)), {
          fil: "rgba(100,100,100,0.014)",
          str: "none",
        });
      }
      var pts;
      if (a.phase == "crescent") {
        var side = randChoice([-1, 1]);
        var kk = normRand(0.2, 0.55);
        var outer = ellipse(x, y, a.r, a.r, 30, -Math.PI / 2, Math.PI / 2);
        var inner = ellipse(x, y, a.r * kk, a.r, 30, Math.PI / 2, -Math.PI / 2);
        pts = outer.concat(inner).map(function(p) {
          return [x + side * (p[0] - x), p[1]];
        });
      } else {
        pts = ellipse(x, y, a.r, a.r, 60);
      }
      canv += poly(pts, {
        fil: "rgba(255,255,255,0.9)",
        str: "none",
      });
      canv += line(pts, 0.7, 0.2, { noi: 0.8 });
      return canv;
    };

    // ==== WATER ===============================================================

    // W1 clump of reeds: stalks with plumes + long leaf blades.
    // wid; cnt; hei; lean (wind); leafy (share of blades); plume (chance)
    this.reeds = function(x, y, args) {
      var a = A(args, {
        wid: normRand(40, 100),
        cnt: 8 + Math.floor(Math.random() * 20),
        hei: normRand(35, 70),
        lean: normRand(-0.35, 0.35),
        leafy: normRand(0.2, 0.7),
        plume: normRand(0.4, 0.9),
      });
      var canv = "";
      for (var i = 0; i < a.cnt; i++) {
        var bx = x + normRand(-0.5, 0.5) * a.wid;
        var h = a.hei * normRand(0.45, 1.1);
        var l = a.lean + normRand(-0.2, 0.2);
        var leaf = Math.random() < a.leafy;
        var pts = [];
        for (var k = 0; k <= 10; k++) {
          var t = k / 10;
          var bend = leaf ? 1.8 : 0.6;
          pts.push([
            bx + Math.sin(l) * h * Math.pow(t, bend) * (leaf ? 0.8 : 0.5),
            y - h * t * (leaf ? 0.8 : 1),
          ]);
        }
        if (leaf) {
          canv += line(pts, 1.6, normRand(0.35, 0.55), {
            fun: function(v) {
              return Math.pow(Math.sin(v * Math.PI), 0.6) * (1 - v * 0.6);
            },
          });
        } else {
          canv += line(pts, 0.6, 0.5, { fun: even });
          if (Math.random() < a.plume) {
            var tip = pts[pts.length - 1];
            canv += blob(tip[0], tip[1] - 4, {
              len: normRand(8, 13),
              wid: 3,
              ang: -Math.PI / 2 + l * 0.6,
              col: ink(normRand(0.5, 0.75)),
            });
          }
        }
      }
      canv += line(
        seg([x - a.wid * 0.7, y + 1], [x + a.wid * 0.7, y + 1], 10),
        0.6,
        0.25,
      );
      return canv;
    };

    // W2 lotus pads with buds or open flowers.
    // cnt; wid (spread); flo (chance a pad has a flower); big (max pad radius);
    // sca (pad and flower size, default 1)
    this.lotus = function(x, y, args) {
      var a = A(args, {
        cnt: 2 + Math.floor(Math.random() * 7),
        wid: normRand(60, 150),
        flo: normRand(0.2, 0.7),
        big: normRand(10, 18),
        sca: 1,
      });
      var ls = a.sca;
      a.big *= ls;
      a.wid *= Math.sqrt(ls);
      var pads = [];
      for (var i = 0; i < a.cnt; i++) {
        pads.push([
          x + normRand(-0.5, 0.5) * a.wid,
          y + normRand(-6, 6) * ls,
          normRand(a.big * 0.5, a.big),
        ]);
      }
      pads.sort(function(p, q) {
        return p[1] - q[1];
      });
      var canv = "";
      var flowers = "";
      for (var i = 0; i < pads.length; i++) {
        var p = pads[i];
        var r = p[2];
        var notch = normRand(0, Math.PI * 2);
        var pts = ellipse(p[0], p[1], r, r * 0.35, 30, notch + 0.35, notch + Math.PI * 2 - 0.35);
        pts.push([p[0], p[1]]);
        canv += poly(pts, { fil: "white", str: "none" });
        canv += line(pts, 0.8, 0.5, { fun: even, noi: 0.3 });
        for (var k = 0; k < 4; k++) {
          var va = normRand(0, Math.PI * 2);
          canv += line(
            seg([p[0], p[1]], [p[0] + Math.cos(va) * r * 0.7, p[1] + Math.sin(va) * r * 0.25], 3),
            0.4,
            0.25,
          );
        }
        if (Math.random() < a.flo) {
          var sh = normRand(15, 35) * ls;
          var top = [p[0] + normRand(-4, 4) * ls, p[1] - sh];
          flowers += line(qb([p[0], p[1]], [p[0], p[1] - sh * 0.5], top, 6), 0.6, 0.5);
          if (Math.random() < 0.45) {
            flowers += body(top[0], top[1] - 4 * ls, 9 * ls, 6 * ls, -Math.PI / 2, 0.5);
          } else {
            var petals = [-1.2, -0.6, 0, 0.6, 1.2];
            for (var k = 0; k < petals.length; k++) {
              flowers += body(
                top[0] + Math.sin(petals[k]) * 4 * ls,
                top[1] - (3 + Math.cos(petals[k]) * 3) * ls,
                9 * ls,
                5 * ls,
                -Math.PI / 2 + petals[k] * 0.8,
                0.45,
              );
            }
          }
        }
      }
      return canv + flowers;
    };

    // W5 wooden pier on posts, running out from the shore at x.
    // len; hei (deck height); lan (stone lantern at the end); fli
    this.pier = function(x, y, args) {
      var a = A(args, {
        len: normRand(70, 200),
        hei: normRand(8, 20),
        lan: Math.random() < 0.3,
        fli: flip(),
      });
      var dir = a.fli ? -1 : 1;
      var dy = y - a.hei;
      var dep = 6; // depth of the deck surface (slight top-down view)
      var canv = line(seg([x - dir * 20, y + 1], [x + dir * (a.len + 30), y + 1], 12), 0.6, 0.3);
      for (var px = 6; px <= a.len; px += 18) {
        for (var row = 0; row < 2; row++) {
          var gx = x + dir * (px + row * 3);
          var gy = dy - row * dep;
          canv += line(seg([gx, gy], [gx + normRand(-0.8, 0.8), y + 4 - row * 2], 4), 1.6, row ? 0.35 : 0.6, { fun: even });
        }
        canv += line(seg([x + dir * px - 5, y + 2], [x + dir * px + 5, y + 2], 3), 0.5, 0.3);
        canv += line(seg([x + dir * px, y + 8], [x + dir * px, y + 14], 2), 0.7, 0.15);
      }
      var surf = [[x, dy], [x + dir * a.len, dy], [x + dir * (a.len + 3), dy - dep], [x + dir * 3, dy - dep]];
      canv += shape(surf, 0.9, 0.55);
      canv += shape([[x, dy], [x + dir * a.len, dy], [x + dir * a.len, dy + 3], [x, dy + 3]], 0.9, 0.55);
      for (var px = 3; px < a.len; px += 4) {
        canv += line(seg([x + dir * px, dy], [x + dir * (px + 3), dy - dep], 2), 0.35, 0.3);
      }
      if (a.lan) {
        canv += D.lantern(x + dir * (a.len - 6), dy - dep * 0.4, { sca: 0.5, sty: "post" });
      }
      return canv;
    };

    // W6 stone bridge with dashed reflection.
    // arches: 1 (round "moon" bridge) | 3 (low three-arch bridge); span; hei
    this.bridge = function(x, y, args) {
      var a = A(args, {
        arches: randChoice([1, 1, 3]),
        span: normRand(90, 170),
        hei: 0,
      });
      var n = a.arches;
      if (!a.hei) {
        a.hei = n == 1 ? a.span * 0.33 : a.span * 0.15;
      }
      var arcs = []; // [centre x, radius]
      if (n == 1) {
        arcs.push([x, Math.min(a.span * 0.27, a.hei * 0.7)]);
      } else {
        var zone = a.span * 0.72;
        for (var i = 0; i < n; i++) {
          var mid = i == (n - 1) / 2;
          arcs.push([x + ((i - (n - 1) / 2) * zone) / n, (zone / n) * 0.4 * (mid ? 1.15 : 0.9)]);
        }
      }
      var deck = [];
      for (var i = 0; i <= 30; i++) {
        var u = i / 30;
        var h = n == 1
          ? Math.pow(Math.sin(u * Math.PI), 0.8)
          : Math.min(1, Math.sin(u * Math.PI) * 2.2) * (0.85 + 0.15 * Math.sin(u * Math.PI));
        deck.push([x + (u - 0.5) * a.span, y - a.hei * h - 2]);
      }
      var bottom = [[x + a.span / 2, y]];
      for (var i = arcs.length - 1; i >= 0; i--) {
        bottom = bottom.concat(ellipse(arcs[i][0], y, arcs[i][1], arcs[i][1], 16, Math.PI * 2, Math.PI));
      }
      bottom.push([x - a.span / 2, y]);
      var canv = poly(deck.concat(bottom), { fil: "white", str: "none" });
      canv += line(deck, 1.4, 0.55, { fun: even });
      var rail = deck.map(function(v) {
        return [v[0], v[1] - 6];
      });
      canv += line(rail.slice(3, -3), 0.7, 0.45, { fun: even });
      for (var i = 3; i < deck.length - 3; i += 3) {
        canv += line(seg(deck[i], rail[i], 2), 0.5, 0.45);
      }
      for (var j = 0; j < arcs.length; j++) {
        var cx = arcs[j][0];
        var R = arcs[j][1];
        canv += line(ellipse(cx, y, R, R, 24, Math.PI, Math.PI * 2), 1.2, 0.55, { fun: even });
        for (var k = 1; k < 10; k++) {
          var t = Math.PI + (Math.PI * k) / 10;
          canv += line(seg([cx + Math.cos(t) * R, y + Math.sin(t) * R], [cx + Math.cos(t) * R * 1.18, y + Math.sin(t) * R * 1.18], 2), 0.5, 0.35);
        }
        var refl = ellipse(cx, y, R, R * 0.9, 24, 0, Math.PI);
        for (var i = 0; i < refl.length - 2; i += 3) {
          canv += line(div(refl.slice(i, i + 2), 3), 0.6, 0.3);
        }
      }
      for (var side = -1; side <= 1; side += 2) {
        canv += line(seg([x + side * a.span * 0.5, y + 1], [x + side * a.span * 0.8, y + 1], 6), 0.6, 0.3);
      }
      return canv;
    };

    // W7 red-crowned crane.
    // pose: "stand" (one leg) | "feed" (head down) | "fly"; sca; fli
    this.crane = function(x, y, args) {
      var a = A(args, { sca: normRand(0.9, 1.3), fli: flip(), pose: randChoice(["stand", "feed", "fly"]) });
      var s = a.sca;
      var dir = a.fli ? -1 : 1;
      // Every part starts inside the body (or head) and is drawn before the
      // white-filled body, so joints are always covered: nothing floats.
      var under = "";
      var over = "";
      var head;
      var bodyC;
      var bodyAng;
      var bodyLen = 24 * s;
      var bodyWid;
      if (a.pose == "fly") {
        var by = y - 40 * s;
        bodyC = [x, by];
        bodyAng = 0;
        bodyWid = 8 * s;
        var wing = function(sg, k) {
          var tip = function(dx, dy) {
            return [x - dir * dx * s, by + sg * dy * k * s];
          };
          var pts = [[x - 7 * s, by], [x + 7 * s, by], tip(-1, 16), tip(8, 28), tip(18, 24), tip(13, 3)];
          var c = shape(pts, 0.8, sg < 0 ? 0.5 : 0.42);
          for (var f = 0; f < 5; f++) {
            var u = f / 4;
            var e = [x - dir * (-1 + 19 * u) * s, by + sg * (16 + 10 * Math.sin(u * Math.PI)) * k * s];
            c += line(seg([x - dir * 2 * s, by], e, 4), 0.4, 0.3);
          }
          c += blob(x - dir * 13 * s, by + sg * 25 * k * s, {
            len: 11 * s,
            wid: 4 * s,
            ang: Math.atan2(-sg * 4 * k, dir * 10),
            col: ink(0.75),
          });
          return c;
        };
        under += wing(1, 0.7);
        // trailing legs, from inside the body
        under += line(seg([x - dir * 4 * s, by + 1 * s], [x - dir * 30 * s, by + 4 * s], 5), 0.7, 0.55, { fun: even });
        head = [x + dir * 26 * s, by - 2 * s];
        under += line(seg([x + dir * 4 * s, by], head, 8), 1.4 * s, 0.55, { fun: even });
        over += wing(-1, 1);
      } else {
        bodyC = [x + dir * 1 * s, y - 29 * s];
        bodyAng = dir > 0 ? -0.15 : Math.PI + 0.15;
        bodyWid = 11 * s;
        if (a.pose == "stand") {
          under += line(seg([x, y], [x, y - 30 * s], 5), 0.7, 0.6, { fun: even });
          // tucked leg: from the body, knee back, foot resting on the standing leg
          under += line([[x - dir * 1 * s, y - 27 * s], [x - dir * 6 * s, y - 17 * s], [x, y - 12 * s]], 0.6, 0.5, { fun: even });
          head = [x + dir * 12 * s, y - 55 * s];
        } else {
          under += line(seg([x - 3 * s, y], [x - 1 * s, y - 30 * s], 5), 0.7, 0.6, { fun: even });
          under += line(seg([x + 4 * s, y], [x + 2 * s, y - 30 * s], 5), 0.7, 0.6, { fun: even });
          head = [x + dir * 23 * s, y - 6 * s];
        }
        // dark tail plume, half tucked under the body
        under += blob(x - dir * 12 * s, y - 28 * s, { len: 13 * s, wid: 7 * s, ang: dir > 0 ? Math.PI + 0.3 : -0.3, col: ink(0.8) });
        var nb = [x + dir * 6 * s, y - 31 * s];
        var ctrl = a.pose == "stand" ? [x + dir * 2 * s, y - 46 * s] : [x + dir * 25 * s, y - 40 * s];
        under += line(qb(nb, ctrl, head, 10), 1.4 * s, 0.55, { fun: even });
      }
      var canv = under + body(bodyC[0], bodyC[1], bodyLen, bodyWid, bodyAng, 0.5) + over;
      // beak first, then the head on top so they join
      var beak = a.pose == "feed" ? [head[0] + dir * 4 * s, head[1] + 8 * s] : [head[0] + dir * 11 * s, head[1] + 1.5 * s];
      canv += line(seg([head[0] + dir * 1 * s, head[1]], beak, 3), 0.7, 0.6, { fun: function(v) { return 1 - v * 0.7; } });
      canv += blob(head[0] + dir * 1 * s, head[1], { len: 5.5 * s, wid: 4 * s, ang: 0, col: ink(0.65), noi: 0.1 });
      canv += poly(ellipse(head[0] + dir * 0.8 * s, head[1] - 1.6 * s, 1.4 * s, 1.1 * s, 10), { fil: "rgba(190,50,40,0.85)", str: "none" });
      return canv;
    };

    // W8 ducks on the water.
    // form: "group" | "family" (mother + ducklings in a line) | "dive" (some tails-up)
    this.ducks = function(x, y, args) {
      var a = A(args, {
        cnt: 2 + Math.floor(Math.random() * 4),
        sca: normRand(0.9, 1.2),
        form: randChoice(["group", "family", "dive"]),
      });
      var dir = randChoice([-1, 1]);
      var duck = function(bx, by, s) {
        var c = body(bx, by - 2 * s, 13 * s, 6 * s, 0, 0.55);
        var hx = bx + dir * 6 * s;
        var hy = by - 7 * s;
        c += shape(ellipse(hx, hy, 2.6 * s, 2.4 * s, 12), 0.6, 0.55);
        c += line(seg([hx + dir * 2 * s, hy + 0.5], [hx + dir * 5 * s, hy + 1.2], 2), 0.6, 0.6);
        c += line(seg([bx - 9 * s, by + 2], [bx + 9 * s, by + 2], 5), 0.5, 0.3);
        return c;
      };
      var diving = function(bx, by, s) {
        var c = body(bx, by - 3 * s, 9 * s, 5 * s, -Math.PI / 2 + dir * 0.7, 0.55);
        c += blob(bx - dir * 1 * s, by - 7 * s, { len: 4 * s, wid: 2.5 * s, ang: -Math.PI / 2, col: ink(0.6) });
        for (var r = 1; r <= 2; r++) {
          c += line(ellipse(bx, by + 1, 6 * r * s, 1.3 * r * s, 20), 0.4, 0.35 - r * 0.1);
        }
        return c;
      };
      var canv = "";
      for (var i = 0; i < a.cnt; i++) {
        if (a.form == "family") {
          var s = i == 0 ? a.sca : a.sca * normRand(0.45, 0.55);
          canv += duck(x - dir * i * (i == 0 ? 0 : 11) * a.sca - dir * (i ? 6 : 0), y + normRand(-1, 1), s);
        } else {
          var bx = x + i * 20 * a.sca + normRand(-5, 5);
          var by = y + normRand(-4, 4);
          var s = a.sca * normRand(0.8, 1.1);
          canv += a.form == "dive" && i % 2 ? diving(bx, by, s) : duck(bx, by, s);
        }
      }
      return canv;
    };

    // ==== FLAT ISLANDS ========================================================

    // F1 weeping willow, ink-painting style: a knotted trunk forks into a few
    // heavy limbs; long whip strands rise from the twig ends, arch outward and
    // fall in curves, carrying small pointed leaf dashes.
    // sty: "young" | "old" (thick pollarded trunk) | "lean" (over water);
    // hei; wind (-1..1 pushes the strands sideways); fli
    this.willow = function(x, y, args) {
      var a = A(args, {
        hei: normRand(90, 160),
        sty: randChoice(["young", "old", "old", "lean"]),
        wind: 0,
        fli: flip(),
      });
      var dir = a.fli ? -1 : 1;
      var H = a.hei;
      var cfg = {
        young: { tr: 0.42, w: H / 24, lean: normRand(-0.08, 0.08), dep: 2, nk: 2, den: 0.7, fall: [0.45, 0.85], ll: 0.34 },
        old: { tr: 0.26, w: H / 8, lean: normRand(-0.1, 0.1), dep: 3, nk: 3, den: 0.85, fall: [0.35, 0.75], ll: 0.3 },
        lean: { tr: 0.5, w: H / 14, lean: 0.8, dep: 3, nk: 2, den: 0.8, fall: [0.55, 1.05], ll: 0.27 },
      }[a.sty];
      var wood = "";
      var tips = [];

      var limbShape = function(pts, wf, knots) {
        var L = [];
        var R = [];
        var n = pts.length - 1;
        var n0 = Math.random() * 100;
        for (var i = 0; i <= n; i++) {
          var p0 = pts[Math.max(i - 1, 0)];
          var p1 = pts[Math.min(i + 1, n)];
          var an = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
          var w = (wf(i / n) / 2) * (0.85 + 0.3 * Noise.noise(i * 0.4, n0));
          L.push([pts[i][0] + Math.cos(an - Math.PI / 2) * w, pts[i][1] + Math.sin(an - Math.PI / 2) * w]);
          R.push([pts[i][0] + Math.cos(an + Math.PI / 2) * w, pts[i][1] + Math.sin(an + Math.PI / 2) * w]);
        }
        var c = poly(L.concat(R.slice().reverse()), { fil: "white", str: "none" });
        c += line(L, 1.4, 0.6, { fun: even, noi: 0.9 }) + line(R, 1.4, 0.6, { fun: even, noi: 0.9 });
        // bark: short strokes along the grain
        for (var k = 0; k < n * 2.5; k++) {
          var i = Math.floor(normRand(0, n));
          var u = normRand(0.15, 0.85);
          var p = [L[i][0] * u + R[i][0] * (1 - u), L[i][1] * u + R[i][1] * (1 - u)];
          var q = [L[i + 1][0] * u + R[i + 1][0] * (1 - u), L[i + 1][1] * u + R[i + 1][1] * (1 - u)];
          var f = normRand(0.4, 1.2);
          c += line(seg(p, [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f], 3), normRand(0.5, 1.1), normRand(0.35, 0.6));
        }
        // knots / burls
        for (var k = 0; k < knots; k++) {
          var i = Math.floor(normRand(1, n - 1));
          var r = wf(i / n) * normRand(0.12, 0.22);
          var o = normRand(-0.25, 0.25) * wf(i / n);
          c += blob(pts[i][0] + o, pts[i][1], { len: r * 2.4, wid: r * 1.3, ang: Math.PI / 2 + normRand(-0.3, 0.3), col: ink(0.6) });
        }
        return c;
      };

      var limb = function(p, ang, len, w, d) {
        var pts = [p];
        var cur = p.slice();
        var an = ang;
        var n = 8;
        var drift = normRand(-0.06, 0.06);
        for (var i = 1; i <= n; i++) {
          an += drift + normRand(-0.15, 0.15);
          cur = [cur[0] + (Math.cos(an) * len) / n, cur[1] + (Math.sin(an) * len) / n];
          pts.push(cur.slice());
        }
        var wf = function(t) {
          var taper = d >= cfg.dep ? 0.85 : 0.4;
          return w * (1 - taper * t) * (d == 0 ? 1 + 0.6 * Math.max(0, 1 - t * 4) : 1);
        };
        if (w > 2.4) {
          wood += limbShape(pts, wf, d == 0 ? (a.sty == "old" ? 4 : 1) : Math.random() < 0.4 ? 1 : 0);
        } else {
          wood += line(pts, w, 0.6, {
            fun: function(v) {
              return 1 - 0.6 * v;
            },
          });
        }
        if (d >= cfg.dep) {
          tips.push(pts[n], pts[Math.floor(n * 0.55)]);
          return;
        }
        var k = d == 0 ? cfg.nk : 2 + (Math.random() < 0.35 ? 1 : 0);
        for (var j = 0; j < k; j++) {
          var spread = (j - (k - 1) / 2) * normRand(0.5, 0.8);
          var na = an + spread;
          na += (-Math.PI / 2 - na) * 0.25; // limbs reach upward
          limb(pts[n], na, H * cfg.ll * Math.pow(0.68, d) * normRand(0.8, 1.15), w * 0.6, d + 1);
        }
        if (d > 0 && Math.random() < 0.5) {
          limb(pts[Math.floor(n * 0.5)], an + randChoice([-1, 1]) * normRand(0.6, 1), H * cfg.ll * Math.pow(0.68, d + 1), w * 0.5, d + 1);
        }
      };

      var top0 = [x, y];
      limb(top0, -Math.PI / 2 + cfg.lean * dir, H * cfg.tr, cfg.w, 0);
      var cx = x + Math.sin(cfg.lean * dir) * H * cfg.tr;

      var back = "";
      var front = "";
      var strand = function(p, side, alpha) {
        var pts = [p.slice()];
        var cur = p.slice();
        var an = -Math.PI / 2 + side * normRand(0.4, 1.3);
        var target = (side > 0 ? Math.PI / 2 : -Math.PI * 1.5) - a.wind * 0.6;
        var L = Math.max(18, (y - p[1]) * normRand(cfg.fall[0], cfg.fall[1]));
        var st = 3;
        var kk = normRand(0.1, 0.2);
        var ph = Math.random() * 6;
        for (var i = 0; i < L / st; i++) {
          an += (target - an) * kk;
          cur = [cur[0] + Math.cos(an) * st + Math.sin(ph + i * 0.35) * 0.25, cur[1] + Math.sin(an) * st];
          if (cur[1] > y - 2) {
            break;
          }
          pts.push(cur.slice());
        }
        if (pts.length < 3) {
          return "";
        }
        var c = line(pts, 0.45, alpha * 0.8, {
          fun: function(v) {
            return 1 - 0.6 * v;
          },
        });
        for (var i = 2; i < pts.length; i++) {
          if (Math.random() < 0.3 + 0.4 * (i / pts.length)) {
            var sa = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]);
            var side2 = i % 2 ? 1 : -1;
            c += blob(pts[i][0] + side2 * 1.2, pts[i][1], {
              len: normRand(3.5, 6.5),
              wid: normRand(1.1, 1.8),
              ang: sa + side2 * normRand(0.25, 0.6),
              col: ink(alpha * normRand(0.7, 1.3)),
            });
          }
        }
        return c;
      };
      for (var i = 0; i < tips.length; i++) {
        var t = tips[i];
        var dx = t[0] - cx;
        var cnt = Math.round(cfg.den * normRand(1.5, 3.5));
        for (var j = 0; j < cnt; j++) {
          var side = a.sty == "lean" && Math.random() < 0.8 ? dir : Math.abs(dx) < 4 ? randChoice([-1, 1]) : dx > 0 ? 1 : -1;
          if (Math.random() < 0.5) {
            back += strand(t, side, 0.22);
          } else {
            front += strand(t, side, 0.42);
          }
        }
      }
      return back + wood + front;
    };

    // F2 bamboo: segmented culms, fans of dark leaves.
    // cnt (culms); hei; wind (-1..1, 0 = still air); thick
    this.bamboo = function(x, y, args) {
      var a = A(args, {
        cnt: 2 + Math.floor(Math.random() * 7),
        hei: normRand(90, 170),
        wind: randChoice([0, 0, -1, 1]) * normRand(0.6, 1),
        thick: normRand(1.6, 2.8),
      });
      var culms = "";
      var leaves = "";
      for (var c = 0; c < a.cnt; c++) {
        var bx = x + normRand(-1, 1) * (10 + a.cnt * 4);
        var h = a.hei * normRand(0.65, 1.05);
        var lean = normRand(-0.12, 0.12) + a.wind * 0.08;
        var bend = a.wind ? a.wind * normRand(0.5, 0.9) : normRand(-0.4, 0.4);
        var cen = function(t) {
          return [bx + Math.sin(lean) * h * t + bend * t * t * h * 0.12, y - h * t];
        };
        var nseg = 8 + Math.floor(Math.random() * 4);
        // one continuous stroke per culm (stroke() tapers both ends of every
        // line, so drawing each segment separately left a chain of beads),
        // thinning toward the top; the nodes are drawn across it
        var pts = [];
        for (var k = 0; k <= nseg * 6; k++) {
          pts.push(cen(k / (nseg * 6)));
        }
        culms += line(pts, a.thick, 0.55, {
          fun: function(v) {
            return 1 - v * 0.5;
          },
          noi: 0.3,
        });
        for (var i = 0; i < nseg; i++) {
          var t0 = i / nseg;
          var t1 = (i + 1) / nseg;
          var w = a.thick * (1 - t0 * 0.5);
          var nd = cen(t1);
          culms += line(seg([nd[0] - w * 1.4, nd[1]], [nd[0] + w * 1.4, nd[1] - 0.5], 3), 0.7, 0.7);
          if (t1 > 0.4 && t1 < 0.98 && Math.random() < 0.6) {
            var side = a.wind && Math.random() < 0.75 ? Math.sign(a.wind) : Math.random() < 0.5 ? 1 : -1;
            var tw = [nd[0] + side * normRand(8, 16), nd[1] - normRand(2, 8)];
            leaves += line(seg(nd, tw, 4), 0.5, 0.45);
            var nlf = 3 + Math.floor(Math.random() * 3);
            for (var j = 0; j < nlf; j++) {
              var la = a.wind
                ? Math.PI / 2 - a.wind * normRand(0.9, 1.4) + normRand(-0.25, 0.25)
                : Math.PI / 2 + side * normRand(-0.3, 1.1) + normRand(-0.25, 0.25);
              var ll = normRand(15, 26);
              leaves += blob(tw[0] + (Math.cos(la) * ll) / 2, tw[1] + (Math.sin(la) * ll) / 2, {
                len: ll,
                wid: normRand(3, 4.5),
                ang: la,
                col: ink(normRand(0.55, 0.85)),
                fun: function(v) {
                  return v <= 1 ? Math.pow(Math.sin(v * Math.PI), 0.4) * (1 - v * 0.4) : -Math.pow(Math.sin((v - 1) * Math.PI), 0.4) * (0.6 + (v - 1) * 0.4);
                },
              });
            }
          }
        }
      }
      return culms + leaves;
    };

    // F3 plum blossom: angular zigzag branches with small flowers.
    // hei; wid (trunk); ang (trunk direction; near-horizontal = low branch);
    // twist (how jagged); pink (colored blossoms)
    this.plum = function(x, y, args) {
      var a = A(args, {
        hei: normRand(80, 150),
        wid: normRand(3, 7),
        ang: -Math.PI / 2 + normRand(-0.3, 0.3),
        twist: normRand(0.3, 0.7),
        pink: false,
      });
      var br = "";
      var fl = "";
      var blossom = function(bx, by) {
        if (Math.random() < 0.25) {
          fl += poly(ellipse(bx, by, 1.2, 1.2, 8), { fil: ink(0.7), str: "none" });
          return;
        }
        var r = normRand(2, 3.2);
        for (var p = 0; p < 5; p++) {
          var pa = (p / 5) * Math.PI * 2 + normRand(0, 0.3);
          fl += poly(ellipse(bx + Math.cos(pa) * r * 0.7, by + Math.sin(pa) * r * 0.7, r * 0.6, r * 0.6, 8), {
            fil: a.pink ? "rgba(215,120,135,0.55)" : "white",
            str: ink(0.35),
            wid: 0.4,
          });
        }
        fl += poly(ellipse(bx, by, 0.6, 0.6, 6), { fil: ink(0.7), str: "none" });
      };
      var grow = function(px, py, ang, len, wid, dep) {
        var pts = [[px, py]];
        var a0 = ang;
        for (var k = 0; k < 3; k++) {
          a0 += normRand(-a.twist, a.twist);
          px += (Math.cos(a0) * len) / 3;
          py += (Math.sin(a0) * len) / 3;
          pts.push([px, py]);
        }
        var p = div(pts, 4);
        br += line(p, wid, 0.75, {
          noi: 0.6,
          fun: function(v) {
            return 1 - v * 0.5;
          },
        });
        if (dep <= 2) {
          for (var i = 2; i < p.length; i += 2) {
            if (Math.random() < 0.4) {
              blossom(p[i][0] + normRand(-3, 3), p[i][1] + normRand(-3, 3));
            }
          }
        }
        if (dep > 0) {
          var kids = randChoice([2, 2, 3]);
          for (var k = 0; k < kids; k++) {
            var st = p[Math.floor(normRand(p.length * 0.4, p.length - 1))];
            grow(st[0], st[1], ang + randChoice([-1, 1]) * normRand(0.35, 1.0), len * normRand(0.6, 0.85), wid * 0.65, dep - 1);
          }
        }
      };
      grow(x, y, a.ang, a.hei * 0.45, a.wid, 4);
      return br + fl;
    };

    // F4 terraced fields on a hill.
    // wid; hei; rows; hut (small house on top)
    this.terraces = function(x, y, args) {
      var a = A(args, {
        wid: normRand(200, 340),
        hei: normRand(50, 120),
        rows: 5 + Math.floor(Math.random() * 8),
        hut: Math.random() < 0.4,
      });
      var n0 = Math.random() * 100;
      var hill = function(u) {
        return a.hei * Math.pow(Math.sin(u * Math.PI), 1.2) * (0.8 + 0.4 * Noise.noise(u * 3, n0));
      };
      var N = 60;
      var outline = [];
      var top = [x, y];
      for (var i = 0; i <= N; i++) {
        var p = [x + (i / N - 0.5) * a.wid, y - hill(i / N)];
        outline.push(p);
        if (p[1] < top[1]) {
          top = p;
        }
      }
      var canv = poly(outline, { fil: "white", str: "none" });
      canv += line(outline, 1.2, 0.35, { noi: 0.8 });
      for (var r = 1; r < a.rows; r++) {
        var lv = (r / a.rows) * a.hei * 0.95;
        var cur = [];
        var flush = function() {
          if (cur.length > 2) {
            canv += line(cur, 0.8, 0.45, { fun: even });
            canv += line(cur.map(function(v) {
              return [v[0], v[1] + 2.5];
            }), 0.5, 0.2, { fun: even });
            for (var k = 1; k < cur.length - 1; k += 3) {
              if (Math.random() < 0.4) {
                canv += line(seg([cur[k][0], cur[k][1] - 1], [cur[k][0] + 0.5, cur[k][1] - 3.5], 2), 0.4, 0.3);
              }
            }
          }
          cur = [];
        };
        for (var i = 0; i <= N; i++) {
          var u = i / N;
          if (hill(u) > lv + 2) {
            cur.push([x + (u - 0.5) * a.wid, y - lv + Math.sin(u * Math.PI) * 7 * (1 - r / a.rows) + (Noise.noise(u * 8, r, n0) - 0.5) * 4]);
          } else {
            flush();
          }
        }
        flush();
      }
      if (a.hut) {
        canv += Arch.arch02(top[0], top[1] + 3, 0, { wid: 24, sto: 2, rot: Math.random(), sty: randChoice([1, 2, 3]) });
      }
      return canv;
    };

    // F5 stone lantern.
    // sty: "post" | "tall" | "squat" (wide-roofed, three legs); sca
    this.lantern = function(x, y, args) {
      var a = A(args, { sca: 1, sty: randChoice(["post", "tall", "squat"]) });
      var s = a.sca;
      var canv = "";
      var yy = y;
      var roofW = 13;
      if (a.sty == "squat") {
        var legs = [[-11, -5], [0, 0], [11, 5]];
        for (var i = 0; i < legs.length; i++) {
          canv += line(qb([x + legs[i][0] * s, y], [x + legs[i][0] * 0.8 * s, y - 5 * s], [x + legs[i][1] * s, y - 8 * s]), 1.6 * s, 0.6, { fun: even });
        }
        canv += shape(rect(x, y - 8 * s, 18 * s, 2.5 * s));
        yy = y - 10.5 * s;
        canv += shape(rect(x, yy, 12 * s, 8 * s));
        canv += poly(rect(x, yy - 2 * s, 6 * s, 4 * s), { fil: ink(0.55), str: "none" });
        yy -= 8 * s;
        roofW = 20;
      } else {
        var post = a.sty == "tall" ? 26 : 14;
        canv += shape([[x - 9 * s, y], [x + 9 * s, y], [x + 6 * s, y - 4 * s], [x - 6 * s, y - 4 * s]]);
        canv += shape(rect(x, y - 4 * s, 5 * s, post * s));
        yy = y - (4 + post) * s;
        if (a.sty == "tall") {
          canv += shape(rect(x, yy + 10 * s, 9 * s, 2 * s));
        }
        canv += shape(rect(x, yy, 14 * s, 3 * s));
        yy -= 3 * s;
        canv += shape(rect(x, yy, 10 * s, 9 * s));
        canv += poly(rect(x, yy - 2 * s, 5 * s, 5 * s), { fil: ink(0.55), str: "none" });
        yy -= 9 * s;
      }
      // curved roof with upturned corners
      var r = [];
      for (var i = 0; i <= 12; i++) {
        var u = i / 12;
        var e = Math.abs(2 * u - 1);
        r.push([x + (u - 0.5) * 2 * roofW * s, yy - (1 - Math.pow(e, 0.7)) * 7 * s - Math.pow(e, 8) * 2 * s]);
      }
      canv += shape(r.concat([[x + roofW * 0.85 * s, yy + 1 * s], [x - roofW * 0.85 * s, yy + 1 * s]]), 0.8, 0.55);
      canv += body(x, yy - 9 * s, 4 * s, 3.5 * s, -Math.PI / 2, 0.55);
      return canv;
    };

    // F6 stone stele with columns of inscription.
    // sty: "plain" | "broken" (tilted, chipped); sca
    this.stele = function(x, y, args) {
      var a = A(args, { sca: 1, sty: randChoice(["plain", "plain", "broken"]) });
      var s = a.sca;
      var canv = "";
      var base = y - 6 * s;
      canv += shape([[x - 15 * s, y], [x + 15 * s, y], [x + 13 * s, y - 6 * s], [x - 13 * s, y - 6 * s]]);
      var slab = [[x - 9 * s, base], [x + 9 * s, base]];
      if (a.sty == "broken") {
        slab = slab.concat([[x + 9 * s, base - 30 * s], [x + 5 * s, base - 33 * s], [x + 2 * s, base - 29 * s], [x - 3 * s, base - 36 * s], [x - 9 * s, base - 34 * s]]);
      } else {
        slab = slab.concat(ellipse(x, base - 40 * s, 9 * s, 6 * s, 12, 0, -Math.PI));
      }
      var tilt = a.sty == "broken" ? randChoice([-1, 1]) * normRand(0.08, 0.16) : 0;
      slab = rot(slab, x, base, tilt);
      canv += shape(slab, 0.9, 0.55);
      var marks = "";
      var hTop = a.sty == "broken" ? 26 : 38;
      for (var c = -1; c <= 1; c++) {
        for (var yy = base - 6 * s; yy > base - hTop * s; yy -= normRand(2.5, 4) * s) {
          if (Math.random() < (a.sty == "broken" ? 0.5 : 0.8)) {
            var cx = x + c * 4.5 * s;
            var tl = normRand(0.8, 2.2) * s;
            marks += line(rot([[cx - tl, yy], [cx, yy + 0.2], [cx + tl, yy + normRand(-0.6, 0.6)]], x, base, tilt), 0.6, 0.45);
          }
        }
      }
      canv += marks;
      if (a.sty == "broken") {
        for (var k = 0; k < 8; k++) {
          var gx = x + normRand(-14, 14) * s;
          canv += line(seg([gx, y], [gx + normRand(-2, 2), y - normRand(3, 7) * s], 2), 0.5, 0.4);
        }
      }
      return canv;
    };

    // curved roof with upturned eaves; (cx, by) = eave line centre
    var eaveRoof = function(cx, by, w, h) {
      var pts = [];
      for (var i = 0; i <= 20; i++) {
        var u = i / 20;
        var e = Math.pow(Math.abs(2 * u - 1), 6);
        pts.push([cx + (u - 0.5) * w, by - h + Math.pow(Math.abs(2 * u - 1), 2) * h * 0.6 - e * h * 0.5]);
      }
      var outline = pts.concat([[cx + w * 0.45, by], [cx - w * 0.45, by]]);
      var c = shape(outline, 0.9, 0.55);
      for (var i = 2; i < 19; i++) {
        c += line(seg([pts[i][0], pts[i][1] + 1], [pts[i][0], by - 1], 2), 0.3, 0.3);
      }
      return c;
    };

    // F7 ceremonial gate (paifang).
    // bays: 1 | 3; roof (false = plain timber gate); wid; hei
    this.gate = function(x, y, args) {
      var a = A(args, {
        wid: normRand(55, 85),
        hei: normRand(50, 70),
        bays: randChoice([1, 1, 3]),
        roof: Math.random() < 0.75,
      });
      var bay = function(cx, w, h, plaque, rw) {
        var c = "";
        for (var side = -1; side <= 1; side += 2) {
          var px = cx + (side * w) / 2;
          c += shape(rect(px, y, 8, 4));
          c += shape(rect(px, y - 4, a.roof ? 4.5 : 3.5, h - 4));
        }
        c += shape(rect(cx, y - h * 0.72, w + 14, 4.5));
        c += shape(rect(cx, y - h * 0.94, w + (a.roof ? 8 : 22), 3.5));
        if (plaque) {
          c += shape(rect(cx, y - h * 0.72 - 4.5, 18, h * 0.22 - 8));
        }
        if (a.roof) {
          c += eaveRoof(cx, y - h * 0.94 - 3.5, rw || w + 34, rw ? 10 : 12);
        }
        return c;
      };
      if (a.bays == 1) {
        return bay(x, a.wid, a.hei, true);
      }
      var cw = a.wid * 0.8;
      var sw = a.wid * 0.55;
      var off = cw / 2 + sw / 2;
      return bay(x - off, sw, a.hei * 0.75, false, sw + 16) + bay(x + off, sw, a.hei * 0.75, false, sw + 16) + bay(x, cw, a.hei, true);
    };

    // F9 scholar beneath a tree.
    // fig (person or not); tree: "old" | "leafy" | "bare"; pose: "seated" | "standing"; sca; fli
    this.scholar = function(x, y, args) {
      var a = A(args, {
        sca: 1,
        fli: flip(),
        fig: true,
        tree: randChoice(["old", "leafy", "bare"]),
        pose: randChoice(["seated", "standing"]),
      });
      var s = a.sca;
      var dir = a.fli ? -1 : 1;
      var canv = "";
      // SCALE: a small figure (sca < 1) keeps a full-size tree; trees are
      // sized like the island groves, not like the person
      var ts = Math.max(1, s);
      if (a.tree == "old") {
        canv += Tree.tree04(x - dir * 30 * s, y, { hei: normRand(130, 170) * ts, wid: 4 * ts });
      } else if (a.tree == "leafy") {
        canv += Tree.tree06(x - dir * 26 * s, y, { hei: 55 * ts, wid: 4 * ts });
      } else {
        canv += Tree.tree08(x - dir * 34 * s, y, { hei: 80 * ts });
        canv += Tree.tree08(x - dir * 22 * s, y, { hei: 110 * ts });
      }
      var seated = a.pose == "seated";
      canv += Mount.rock(x + (seated ? 0 : dir * 14 * s), y + 2, Math.random() * 100, {
        wid: (seated ? 22 : 16) * s,
        hei: (seated ? 13 : 9) * s,
        sha: 2,
      });
      if (a.fig) {
        canv += seated
          ? Man.man(x, y - 6 * s, { sca: 0.45 * s, fli: a.fli, ang: POSE.seated() })
          : Man.man(x + dir * 6 * s, y, { sca: 0.5 * s, fli: a.fli, ang: POSE.standing() });
      }
      return canv;
    };

    // F10 figures in conversation.
    // mode: "standing" | "seatedOne" (one sits on a rock) | "bothSeated"; sca
    this.conversation = function(x, y, args) {
      var a = A(args, { sca: 1, mode: randChoice(["standing", "seatedOne", "bothSeated"]) });
      var s = a.sca;
      var canv = "";
      var person = function(px, fli, seated, hat) {
        var c = "";
        if (seated) {
          c += Mount.rock(px, y + 2, Math.random() * 100, { wid: 18 * s, hei: 11 * s, sha: 2 });
          c += Man.man(px, y - 5 * s, { sca: 0.45 * s, fli: fli, ang: POSE.seated(), hat: hat });
        } else {
          c += Man.man(px, y, { sca: 0.5 * s, fli: fli, ang: POSE.talking(), hat: hat });
        }
        return c;
      };
      var gap = (a.mode == "bothSeated" ? 26 : 20) * s;
      canv += person(x - gap, false, a.mode == "bothSeated", Man.hat01);
      canv += person(x + gap, true, a.mode != "standing", Man.hat02);
      return canv;
    };

    // F11 water buffalo.
    // fig (flute-playing rider); pose: "stand" | "graze" | "rest" (lying down); sca; fli
    this.buffalo = function(x, y, args) {
      var a = A(args, {
        sca: normRand(1, 1.4),
        fli: flip(),
        fig: true,
        pose: randChoice(["stand", "graze", "rest"]),
      });
      var s = a.sca;
      var dir = a.fli ? -1 : 1;
      var rest = a.pose == "rest";
      var by = rest ? y - 10 * s : y - 21 * s; // body centre
      var bw = (rest ? 17 : 20) * s;
      // legs, tail, neck and horns start inside the body or head and are
      // drawn first, so the body and head cover every joint
      var canv = "";
      if (rest) {
        // folded front legs tucked under the chest
        canv += line(seg([x + dir * 11 * s, by + 3 * s], [x + dir * 21 * s, y - 1 * s], 3), 3 * s, 0.6, { fun: even });
      } else {
        var legs = [[-14, 0.15], [-9, -0.1], [9, 0.1], [14, -0.15]];
        for (var i = 0; i < legs.length; i++) {
          var lx = x + dir * legs[i][0] * s;
          canv += line(qb([lx, by], [lx + dir * legs[i][1] * 20 * s, y - 7 * s], [lx + dir * legs[i][1] * 6 * s, y]), 2.6 * s, i % 2 ? 0.45 : 0.65, {
            fun: function(v) {
              return 1 - v * 0.55;
            },
          });
        }
      }
      canv += line(qb([x - dir * 17 * s, by - 3 * s], [x - dir * 26 * s, by + 2 * s], [x - dir * 23 * s, by + (rest ? 8 : 12) * s], 8), 0.7, 0.55, { fun: even });
      var hx;
      var hy;
      var hang;
      if (a.pose == "graze") {
        hx = x + dir * 27 * s;
        hy = y - 6 * s;
        hang = 1.1;
      } else {
        hx = x + dir * 27 * s;
        hy = by + (rest ? -2 : 1) * s;
        hang = rest ? 0.4 : 0.7;
      }
      // opaque fills (same tones as ink over paper) so overlaps hide joints
      var hide = "rgb(178,178,178)";
      // neck: smooth band from inside the shoulder to the head
      var ntop = qb([x + dir * 10 * s, by - bw * 0.3], [x + dir * 22 * s, by - bw * 0.42], [hx, hy - 4 * s], 8);
      var nbot = qb([x + dir * 14 * s, by + bw * 0.25], [x + dir * 22 * s, by + bw * 0.2], [hx, hy + 4 * s], 8);
      canv += poly(ntop.concat(nbot.slice().reverse()), { fil: hide, str: "none" });
      canv += line(ntop, 1, 0.6, { fun: even, noi: 0.4 }) + line(nbot, 0.8, 0.45, { fun: even, noi: 0.4 });
      var bpts = blob(x, by, { len: 44 * s, wid: bw, ang: 0, ret: 1, noi: 0.15 });
      canv += poly(bpts, { fil: hide, str: "none" });
      canv += line(bpts, 1, 0.6, { fun: even, noi: 0.4 });
      // horns sweep back from the top of the head
      for (var k = 0; k < 2; k++) {
        var o = (k ? 3 : -1) * s;
        canv += line(qb([hx + o, hy - 1 * s], [hx - dir * 1 * s + o, hy - 15 * s], [hx - dir * 13 * s + o, hy - 13 * s], 10), 1.6 * s, k ? 0.45 : 0.7, {
          fun: function(v) {
            return 1 - v * 0.7;
          },
        });
      }
      // head, centred a little forward of the neck end so they overlap
      var hc = [hx + dir * Math.cos(hang) * 4 * s, hy + Math.sin(hang) * 4 * s];
      canv += blob(hc[0], hc[1], { len: 15 * s, wid: 10 * s, ang: dir > 0 ? hang : Math.PI - hang, col: "rgb(155,155,155)", noi: 0.15 });
      if (a.fig) {
        var flute = function(p0, p1) {
          return line(seg(p0, [p1[0] + (p1[0] - p0[0]) * 0.4, p1[1] + (p1[1] - p0[1]) * 0.4], 3), 0.7, 0.6, { fun: even });
        };
        // seated: the foot hangs one shin-length below the hip, hip on the back
        var backTop = by - (rest ? 8 : 9) * s;
        canv += Man.man(x - dir * 4 * s, backTop + 9.6 * s, {
          sca: 0.32 * s,
          fli: a.fli,
          ite: flute,
          ang: POSE.seatedReach(),
          hat: function() {
            return "";
          },
        });
      }
      return canv;
    };

    // F12 deer.
    // antler; pose: "stand" | "graze" | "look" (looking back); sca; fli
    this.deer = function(x, y, args) {
      var a = A(args, {
        sca: normRand(0.8, 1.4),
        fli: flip(),
        antler: Math.random() < 0.5,
        pose: randChoice(["stand", "graze", "look"]),
      });
      var s = a.sca;
      var dir = a.fli ? -1 : 1;
      var canv = "";
      var legs = [[-9, 0.3], [-6, -0.2], [7, 0.2], [10, -0.3]];
      for (var i = 0; i < legs.length; i++) {
        var lx = x + dir * legs[i][0] * s;
        canv += line([[lx, y - 17 * s], [lx + dir * legs[i][1] * 6 * s, y - 7 * s], [lx + dir * legs[i][1] * 3 * s, y]], 0.9 * s, 0.55, { fun: even });
      }
      var nb = [x + dir * 7 * s, y - 18 * s]; // inside the body
      var hd; // back of the head, where the neck joins
      var face = dir; // which way the head points
      if (a.pose == "graze") {
        hd = [x + dir * 18 * s, y - 7 * s];
      } else if (a.pose == "look") {
        hd = [x + dir * 9 * s, y - 32 * s];
        face = -dir;
      } else {
        hd = [x + dir * 14 * s, y - 32 * s];
      }
      var hang = a.pose == "graze" ? 1.3 : 0.5;
      var hc = [hd[0] + face * Math.cos(hang) * 3.5 * s, hd[1] + Math.sin(hang) * 3.5 * s];
      // tail, ear and neck go under the body and head, so every joint is covered
      canv += blob(x - dir * 10.5 * s, y - 20 * s, { len: 5 * s, wid: 3 * s, ang: dir > 0 ? Math.PI + 0.8 : -0.8, col: ink(0.5) });
      canv += blob(hd[0] - face * 0.5 * s, hd[1] - 2.5 * s, { len: 5 * s, wid: 2 * s, ang: face > 0 ? Math.PI + 0.6 : -0.6, col: ink(0.45) });
      canv += line(seg(nb, hc, 6), 2 * s, 0.45, {
        fun: function(v) {
          return 1 - v * 0.35;
        },
      });
      canv += body(x, y - 17 * s, 26 * s, 11 * s, 0, 0.5);
      for (var k = 0; k < (a.antler ? 7 : 12); k++) {
        canv += poly(ellipse(x + normRand(-8, 7) * s, y - normRand(15, 20) * s, 0.8 * s, 0.6 * s, 6), { fil: ink(0.4), str: "none" });
      }
      canv += body(hc[0], hc[1], 9 * s, 4.5 * s, face > 0 ? hang : Math.PI - hang, 0.55);
      if (a.antler) {
        var base = [hd[0], hd[1] - 2 * s];
        var main = qb(base, [base[0] - face * 2 * s, base[1] - 10 * s], [base[0] - face * 8 * s, base[1] - 15 * s], 8);
        canv += line(main, 0.8, 0.6, { fun: even });
        canv += line(seg(main[3], [main[3][0] + face * 3 * s, main[3][1] - 5 * s], 3), 0.6, 0.6);
        canv += line(seg(main[6], [main[6][0] + face * 1 * s, main[6][1] - 5 * s], 3), 0.6, 0.6);
      }
      return canv;
    };

    // ==== MOUNTAINS ===========================================================

    // one falling column of water from top to bot
    var fall = function(x, top, bot, wid) {
      var hei = bot - top;
      var c = poly([[x - wid / 2, top], [x + wid / 2, top], [x + wid * 0.7, bot], [x - wid * 0.7, bot]], { fil: "white", str: "none" });
      for (var side = -1; side <= 1; side += 2) {
        var edge = [];
        for (var i = 0; i <= 12; i++) {
          var t = i / 12;
          edge.push([x + side * (wid / 2 + wid * 0.2 * t + 2) + normRand(-1.5, 1.5), top + hei * t]);
        }
        c += line(edge, 1.6, 0.6, { noi: 0.9 });
      }
      var nl = Math.max(3, Math.round(wid / 2.5));
      for (var j = 0; j < nl; j++) {
        var fx = (j / (nl - 1) - 0.5) * wid * 0.9;
        var t0 = 0;
        while (t0 < 0.95) {
          var t1 = Math.min(1, t0 + normRand(0.15, 0.5));
          var pts = [];
          for (var k = 0; k <= 6; k++) {
            var t = t0 + ((t1 - t0) * k) / 6;
            pts.push([x + fx * (1 + 0.4 * t) + Math.sin(t * 9 + j) * 0.6, top + hei * t]);
          }
          c += line(pts, 0.5, normRand(0.2, 0.45), { fun: even });
          t0 = t1 + normRand(0.03, 0.1);
        }
      }
      c += blob(x - wid * 0.5, top, { len: wid * 0.6, wid: 4, ang: 0, col: ink(0.6) });
      c += blob(x + wid * 0.55, top + 1, { len: wid * 0.5, wid: 4, ang: 0, col: ink(0.6) });
      return c;
    };

    // M1 waterfall into a misty pool; (x, y) = pool centre.
    // hei; wid
    this.waterfall = function(x, y, args) {
      var a = A(args, {
        hei: normRand(70, 160),
        wid: normRand(12, 40),
      });
      var canv = "";
      for (var side = -1; side <= 1; side += 2) {
        canv += Mount.rock(x + side * a.wid * 1.1, y - a.hei * 0.2, Math.random() * 100, { wid: a.wid * 1.2 + 6, hei: a.hei * 0.85, sha: 3 });
        canv += Mount.rock(x + side * (a.wid * 1.7 + 6), y + 2, Math.random() * 100, { wid: a.wid * 1.1 + 6, hei: a.hei * 0.25, sha: 3 });
      }
      canv += fall(x, y - a.hei, y, a.wid);
      for (var r = 1; r <= 3; r++) {
        canv += line(ellipse(x, y + 4, a.wid * 0.5 * r, 1.5 * r, 24, 0, Math.PI), 0.5, 0.3 - r * 0.06);
      }
      canv += D.mist(x, y + 2, { len: a.wid * 4.5, hei: 16, lay: 7 });
      return canv;
    };

    // M2 stone steps up a slope.
    // shape: "winding" | "switchback" (zigzag) | "straight" (steep, with rail);
    // fig (climber); hei; wid
    this.steps = function(x, y, args) {
      var a = A(args, {
        hei: normRand(70, 120),
        wid: normRand(30, 60),
        shape: randChoice(["winding", "switchback", "straight"]),
        fig: true,
      });
      var tri = function(v) {
        return 2 * Math.abs(v - Math.floor(v + 0.5)) * 2 - 1;
      };
      var cen = function(t) {
        var dx;
        if (a.shape == "switchback") {
          dx = tri(t * 2 + 0.25) * (a.wid / 2) * (1 - t * 0.3);
        } else if (a.shape == "straight") {
          dx = (t - 0.5) * a.wid * 0.6;
        } else {
          dx = Math.sin(t * Math.PI * 2.5) * (a.wid / 2) * (1 - t * 0.3);
        }
        return [x + dx, y - a.hei * t];
      };
      var hw = function(t) {
        return 5 * (1 - t * 0.5);
      };
      var L = [];
      var R = [];
      for (var i = 0; i <= 60; i++) {
        var t = i / 60;
        var c = cen(t);
        L.push([c[0] - hw(t), c[1]]);
        R.push([c[0] + hw(t), c[1]]);
      }
      var canv = poly(L.concat(R.slice().reverse()), { fil: "white", str: "none" });
      canv += line(L, 0.7, 0.4, { fun: even }) + line(R, 0.7, 0.4, { fun: even });
      for (var t = 0.01; t < 1; t += a.shape == "straight" ? 0.03 : 0.022) {
        var c = cen(t);
        canv += line(seg([c[0] - hw(t), c[1]], [c[0] + hw(t), c[1] - 0.6], 3), 0.45, 0.35);
      }
      if (a.shape == "straight") {
        var rail = [];
        for (var t = 0; t <= 1.001; t += 0.1) {
          var c = cen(t);
          var p = [c[0] + hw(t) + 2, c[1]];
          canv += line(seg(p, [p[0], p[1] - 6], 2), 0.5, 0.45);
          rail.push([p[0], p[1] - 6]);
        }
        canv += line(rail, 0.6, 0.45, { fun: even });
      }
      if (a.fig) {
        var p = cen(normRand(0.25, 0.45));
        canv += Man.man(p[0], p[1], { sca: 0.18 });
      }
      return canv;
    };

    // M3 cave in a rock face.
    // fig (seated hermit); fire (small fire + smoke); wid; hei
    this.cave = function(x, y, args) {
      var a = A(args, {
        wid: normRand(35, 65),
        hei: normRand(25, 50),
        fig: true,
        fire: Math.random() < 0.4,
      });
      var canv = Mount.rock(x, y + 2, Math.random() * 100, { wid: a.wid * 1.5, hei: a.hei * 2.2, sha: 4 });
      var mouth = function(k) {
        var pts = [];
        for (var i = 0; i <= 24; i++) {
          var u = i / 24;
          pts.push([x + (u - 0.5) * a.wid * k, y - Math.pow(Math.sin(u * Math.PI), 0.7) * a.hei * k * (0.9 + 0.2 * Noise.noise(u * 4, k))]);
        }
        return pts;
      };
      canv += poly(mouth(1.08), { fil: ink(0.35), str: "none" });
      canv += poly(mouth(0.9), { fil: ink(0.55), str: "none" });
      canv += poly(mouth(0.65), { fil: ink(0.7), str: "none" });
      if (a.fire) {
        var fx = x - a.wid * 0.15;
        for (var k = 0; k < 3; k++) {
          canv += body(fx + (k - 1) * 2, y - 3 - k % 2, normRand(5, 8), 3, -Math.PI / 2 + (k - 1) * 0.3, 0.4);
        }
        canv += line(seg([fx - 4, y], [fx + 4, y], 3), 1.2, 0.6);
        var smoke = [];
        for (var i = 0; i <= 14; i++) {
          var t = i / 14;
          smoke.push([fx + Math.sin(t * 7) * 3 + t * a.wid * 0.3, y - 8 - t * a.hei * 1.3]);
        }
        canv += line(smoke, 1.2, 0.25, { noi: 0.8 });
      }
      if (a.fig) {
        // SCALE: seated, about 0.7x the standing stair climber (sca 0.18)
        canv += Man.man(x + a.wid * 0.12, y - 2, { sca: 0.13, ang: POSE.seated() });
      }
      return canv;
    };

    // ==== PERSONAL TOUCHES ====================================================

    // P1 red name seal (chop): letters stacked in a tall red block, cut out
    // in white. (x, y) = bottom-left corner. size; txt
    this.seal = function(x, y, args) {
      var a = A(args, { size: 26, txt: "FL" });
      var red = "rgba(190,45,40,0.88)";
      var sz = a.size;
      var w = sz * 0.62;
      var h = sz * 1.2;
      var edge = [];
      var corners = [[x, y], [x + w, y], [x + w, y - h], [x, y - h]];
      for (var i = 0; i < 4; i++) {
        var sg = seg(corners[i], corners[(i + 1) % 4], 8);
        for (var k = 0; k < sg.length; k++) {
          edge.push([sg[k][0] + normRand(-0.5, 0.5), sg[k][1] + normRand(-0.5, 0.5)]);
        }
      }
      var canv = poly(edge, { fil: red, str: "none" });
      var chars = a.txt.split("");
      for (var i = 0; i < chars.length; i++) {
        var ty = y - h + (h / chars.length) * (i + 0.78);
        canv += "<text x='" + (x + w / 2).toFixed(1) + "' y='" + ty.toFixed(1) +
          "' font-size='" + (sz * 0.5).toFixed(1) +
          "' font-family='Georgia, serif' font-weight='bold' text-anchor='middle' style='fill:white'>" +
          chars[i] + "</text>";
      }
      // worn speckles, like an old stamp
      for (var k = 0; k < 14; k++) {
        canv += poly(ellipse(x + normRand(1, w - 1), y - normRand(1, h - 1), normRand(0.2, 0.7), normRand(0.2, 0.6), 6), { fil: "rgba(255,255,255,0.7)", str: "none" });
      }
      return canv;
    };

    // P3 easter egg: cyclist.
    // hat: "cap" | "straw"; basket; lean (forward lean of the rider); sca; fli
    this.cyclist = function(x, y, args) {
      var a = A(args, {
        sca: normRand(0.9, 1.4),
        fli: flip(),
        hat: randChoice(["cap", "straw"]),
        basket: Math.random() < 0.5,
        lean: normRand(0.3, 0.9),
      });
      var s = a.sca;
      var dir = a.fli ? -1 : 1;
      var r = 11 * s;
      var msca = 0.4 * s;
      var ang = [0, -Math.PI / 2 + a.lean, 0, 0.35, 1.0, 1.67 - (a.lean - 0.6), -0.4, 1.55 - (a.lean - 0.6), -0.35];
      var ml = 30 * msca;
      var foot = [ml * Math.cos(ang[3]) + ml * Math.cos(ang[3] + ang[4]), ml * Math.sin(ang[3]) + ml * Math.sin(ang[3] + ang[4])];
      var bb = [x, y - r];
      var pedal = [x + dir * 3 * s, y - r + 3 * s];
      var hip = [pedal[0] - dir * foot[0], pedal[1] - foot[1]];
      var seat = [hip[0], hip[1] + 2 * s];
      var rear = [bb[0] - dir * 19 * s, y - r];
      var front = [bb[0] + dir * 22 * s, y - r];
      var head = [front[0] - dir * 4 * s, seat[1] - 1 * s];
      var canv = "";
      canv += line(ellipse(rear[0], rear[1], r, r, 30), 0.9, 0.55, { fun: even });
      canv += line(ellipse(front[0], front[1], r, r, 30), 0.9, 0.55, { fun: even });
      for (var k = 0; k < 4; k++) {
        var sa = (k / 4) * Math.PI;
        for (var w = 0; w < 2; w++) {
          var hub = w ? rear : front;
          canv += line(seg([hub[0] - Math.cos(sa) * r, hub[1] - Math.sin(sa) * r], [hub[0] + Math.cos(sa) * r, hub[1] + Math.sin(sa) * r], 3), 0.3, 0.25);
        }
      }
      var frame = [[bb, rear], [seat, rear], [seat, bb], [bb, head], [seat, head], [head, front]];
      for (var i = 0; i < frame.length; i++) {
        canv += line(seg(frame[i][0], frame[i][1], 4), 0.8, 0.6, { fun: even });
      }
      canv += line(seg(head, [head[0] - dir * 3 * s, head[1] - 4 * s], 3), 0.8, 0.6, { fun: even });
      canv += line(seg(bb, pedal, 2), 0.7, 0.6, { fun: even });
      if (a.basket) {
        var bk = rect(head[0] + dir * 4 * s, head[1] + 1 * s, 7 * s, 5 * s);
        canv += shape(bk, 0.7, 0.55);
        for (var k = 1; k < 3; k++) {
          canv += line(seg([bk[0][0], bk[0][1] - (k * 5 * s) / 3], [bk[1][0], bk[1][1] - (k * 5 * s) / 3], 3), 0.35, 0.4);
        }
      }
      canv += Man.man(hip[0], pedal[1], { sca: msca, fli: a.fli, ang: ang, hat: a.hat == "straw" ? Man.hat02 : Man.hat01 });
      return canv;
    };

    // shared brush helpers for the sprites
    this.util = {
      ink: ink, A: A, flip: flip, line: line, even: even, seg: seg, qb: qb,
      ellipse: ellipse, rot: rot, shape: shape, rect: rect, body: body, POSE: POSE,
    };
  }();

  function water(xoff, yoff, seed, args) {
    var args = args != undefined ? args : {};
    var hei = args.hei != undefined ? args.hei : 2;
    var len = args.len != undefined ? args.len : 800;
    var clu = args.clu != undefined ? args.clu : 10;
    var canv = "";

    // DECO: open-water ripples (args.stag) use shorter lines staggered in
    // depth and sideways, and are cut wherever land stands just in front of
    // them, so they don't show through islands and their trees.
    var stag = args.stag == true;
    var ptlist = [];
    var yk = 0;
    for (var i = 0; i < clu; i++) {
      ptlist.push([]);
      var xk = (Math.random() - 0.5) * (len / 8);
      yk += Math.random() * 5;
      var lk = len / 4 + Math.random() * (len / 4);
      if (stag) {
        yk += normRand(4, 10);
        xk = (i % 2 ? 1 : -1) * normRand(len / 12, len / 5);
        lk = len / 8 + Math.random() * (len / 6);
      }
      var reso = 5;
      for (var j = -lk; j < lk; j += reso) {
        var py = Math.sin(j * 0.2) * hei * Noise.noise(j * 0.1) - 20 + yk;
        if (stag && behindLand(xoff + j + xk, yoff + py)) {
          if (ptlist[ptlist.length - 1].length) {
            ptlist.push([]);
          }
          continue;
        }
        ptlist[ptlist.length - 1].push([j + xk, py]);
      }
    }
    ptlist = ptlist.filter(function(l) {
      return !stag || l.length >= 5; // drop stubs under 25px
    });

    for (var j = 1; j < ptlist.length; j += 1) {
      canv += stroke(
        ptlist[j].map(function(x) {
          return [x[0] + xoff, x[1] + yoff];
        }),
        {
          col:
            "rgba(100,100,100," + (0.3 + Math.random() * 0.3).toFixed(3) + ")",
          wid: 1,
        },
      );
    }

    return canv;
  }

  // DECO: things at the water's edge of a flat island centred on x with
  // width wid: reeds, lotus, a pier, a crane, a leaning willow, or a bridge
  // out to a rock islet.
  //
  // SCALE: one person size for the front of the scene (islands, boats, the
  // water's edge). A standing figure is about 56px at FIG 1, so 0.4 makes
  // people ~22px (1.7m), and props, animals, boats, cranes, ducks, lotus and
  // reeds are all sized against that. Raise it for bigger, easier-to-read
  // figures (everything at the front grows together). Mountain-path figures
  // are drawn a little smaller (~16px), being farther back.
  var FIG = 0.4;
  // reeds about 1.3x a person (the default 35-70 made them ~4.5m)
  function reedHei() {
    return normRand(35, 70) * FIG * 1.15;
  }

  // DECO: rough footprints of every planned mountain and island (MEM.land),
  // so things that belong on the water can stay off land. A mountain covers
  // ~260px either side of its centre, from 200px above its base to 80px below;
  // an island its own width, from 80px above its base to 20px below.
  function landAdd(tag, x, y, w) {
    MEM.land = MEM.land || [];
    var l = tag == "mount"
      ? { kind: "mount", x: x, y: y, hw: 260, up: 200, dn: 80 }
      : { kind: "island", x: x, y: y, hw: w * 0.45 + 15, up: 80, dn: 20 };
    MEM.land.push(l);
    return l;
  }
  // is (x, y) on the water just behind land, where trees or slopes standing
  // in front would have water lines showing through them?
  function behindLand(x, y) {
    var L = MEM.land || [];
    for (var k = 0; k < L.length; k++) {
      var l = L[k];
      var reach = l.kind == "mount" ? 450 : 180;
      if (Math.abs(x - l.x) < l.hw + 20 && l.y > y - 5 && l.y - y < reach) {
        return true;
      }
    }
    return false;
  }
  function landAt(x, y, self) {
    var L = MEM.land || [];
    for (var k = 0; k < L.length; k++) {
      var l = L[k];
      if (l !== self && Math.abs(x - l.x) < l.hw && y > l.y - l.up && y < l.y + l.dn) {
        return true;
      }
    }
    return false;
  }

  // DECO: generative islands (an A/B test favoured low, small,
  // plant-led ones), in two separate steps:
  //
  // islandLand(): the land only. A hill outline from noise (Mount.mountain's
  //   own shape, 180-320px wide) and a rockiness r (0-1, mostly low:
  //   random^1.5). Every 3rd outline point rolls a boulder with chance
  //   r * 0.6, sized by the hill there and by r, so rocky islands become
  //   boulder piles; low shore points also get a small rock (12%). Returns
  //   the drawing (back: hill, front: boulders) and ground(dx), the height
  //   of the land at dx, so sprites can stand on it.
  //
  // islandSprites(): every sprite is rolled once per island, with its own
  //   chance (ISLAND_SPRITES), then put on the best free spot for it. A
  //   sprite with no room left is skipped. Every island gets at least one
  //   tree: if no willow, plum or pine made it, one is picked by the same
  //   weights and put on the top.
  var ISLAND_SPRITES = [
    // [kind, chance per island, where, min gap to other sprites]
    ["willow", 0.45, "top soil", 55],
    ["plum", 0.4, "top", 55],
    ["pine", 0.35, "top rock", 55],
    ["bamboo", 0.3, "slope soil", 45],
    ["pines", 0.35, "slope soil", 30],
  ];
  var ISLAND_REEDS = 0.5; // per end
  function islandWidth() {
    return normRand(180, 320);
  }
  function islandLand(x, y, w, opt) {
    opt = opt || {};
    var rough = opt.r != undefined ? opt.r : Math.pow(Math.random(), 1.5);
    var hei = w * normRand(0.24, 0.34);
    var seed = Math.random() * 100;
    var back = Mount.mountain(x, y, seed, { hei: hei, wid: w, tex: 80, veg: false, arch: false, drop: 0.2 });
    // the hill's outline (Mount.mountain's first contour), 50 points
    var N = 50;
    var hill = [];
    for (var i = 0; i < N; i++) {
      var t = (i / N - 0.5) * Math.PI;
      hill.push([(t / Math.PI) * w, Math.cos(t) * Noise.noise(t + 10, 0, seed) * hei]);
    }
    var boulders = []; // [dx, wid, hei]
    for (var i = 1; i < N - 1; i += 3) {
      if (Math.random() < rough * 0.6) {
        var bh = Math.max(12, hill[i][1] * normRand(0.7, 1.15) * (0.7 + 0.6 * rough));
        boulders.push([hill[i][0], bh * normRand(1.1, 1.5), bh]);
      } else if (opt.rocks !== false && (i < N * 0.2 || i > N * 0.8) && Math.random() < 0.12) {
        boulders.push([hill[i][0], normRand(20, 34), normRand(12, 22)]);
      }
    }
    var hillAt = function(dx) {
      var f = Math.max(0, Math.min(N - 1.001, (dx / w + 0.5) * N));
      var i0 = Math.floor(f);
      return hill[i0][1] + (hill[i0 + 1][1] - hill[i0][1]) * (f - i0);
    };
    // the boulder whose top is the ground at dx, if any
    var rockAt = function(dx) {
      for (var k = 0; k < boulders.length; k++) {
        if (Math.abs(boulders[k][0] - dx) < boulders[k][1] * 0.3 && boulders[k][2] * 0.75 > hillAt(dx)) {
          return boulders[k];
        }
      }
      return null;
    };
    var heightAt = function(dx) {
      var b = rockAt(dx);
      return b ? b[2] * 0.75 : hillAt(dx);
    };
    boulders.sort(function(a, b) {
      return b[2] - a[2]; // big ones behind
    });
    var front = "";
    for (var k = 0; k < boulders.length; k++) {
      front += Mount.rock(x + boulders[k][0], y + (k % 2), Math.random() * 100, { wid: boulders[k][1], hei: boulders[k][2], sha: 4, tex: 30 });
    }
    var spots = []; // candidate places for sprites: [dx, height, on a rock]
    var top = 1;
    for (var i = 3; i < N - 3; i++) {
      var h = heightAt(hill[i][0]);
      top = Math.max(top, h);
      spots.push([hill[i][0], h, !!rockAt(hill[i][0])]);
    }
    return { x: x, y: y, w: w, back: back, front: front, spots: spots, top: top, heightAt: heightAt };
  }
  function islandSprites(land, opt) {
    opt = opt || {};
    var x = land.x;
    var y = land.y;
    var ground = function(dx) {
      return y - land.heightAt(dx) + 5; // a little into the land, so it is rooted
    };
    var placed = [];
    var free = function(dx, gap) {
      for (var k = 0; k < placed.length; k++) {
        if (Math.abs(placed[k] - dx) < gap) {
          return false;
        }
      }
      return true;
    };
    // the best free spot for a sprite: "top" = the upper half,
    // "slope" = between 30% and 80% of the summit; "soil"/"rock" = prefer
    // ground of that kind
    var spot = function(where, gap) {
      var ok = land.spots.filter(function(s) {
        var hf = s[1] / land.top;
        return free(s[0], gap) &&
          (where.indexOf("top") >= 0 ? hf > 0.5 : hf > 0.3 && hf < 0.8) &&
          !(where.indexOf("soil") >= 0 && s[2]);
      });
      if (where.indexOf("rock") >= 0) {
        var rk = ok.filter(function(s) { return s[2]; });
        ok = rk.length ? rk : ok;
      }
      return ok.length ? ok[Math.floor(Math.random() * ok.length)][0] : null;
    };
    var draw = function(kind, dx) {
      var px = x + dx;
      var py = ground(dx);
      if (kind == "willow") {
        return Deco.willow(px, py, { hei: normRand(95, 120), sty: "old" });
      } else if (kind == "plum") {
        return Deco.plum(px, py, { pink: Math.random() < 0.75, hei: normRand(80, 100) });
      } else if (kind == "pine") {
        var lean = (dx < 0 ? -1 : 1) * normRand(0.05, 0.07);
        return Tree.tree03(px, py, { hei: normRand(75, 95), wid: 5, ben: function(t) { return Math.pow(t * lean, 1); } });
      } else if (kind == "bamboo") {
        return Deco.bamboo(px, py, { cnt: randChoice([3, 4, 4, 5]), hei: normRand(85, 105) });
      } else if (kind == "pines") {
        var c = "";
        var cnt = randChoice([2, 3, 4]);
        for (var k = 0; k < cnt; k++) {
          var ddx = dx + normRand(-18, 18);
          c += Tree.tree01(x + ddx, ground(ddx) - 1, { hei: normRand(28, 42), wid: 2.5 });
        }
        return c;
      }
      return "";
    };
    var under = ""; // bamboo and small pines, drawn behind the trees
    var trees = "";
    var ntree = 0;
    var isTree = function(kind) {
      return kind == "willow" || kind == "plum" || kind == "pine";
    };
    for (var k = 0; k < ISLAND_SPRITES.length; k++) {
      var sp = ISLAND_SPRITES[k];
      var roll = Math.random() < sp[1]; // one roll per sprite per island
      if (opt.only != undefined ? opt.only != sp[0] : !roll) {
        continue;
      }
      var dx = spot(sp[2], sp[3]);
      if (dx == null) {
        continue;
      }
      placed.push(dx);
      if (isTree(sp[0])) {
        trees += draw(sp[0], dx);
        ntree++;
      } else {
        under += draw(sp[0], dx);
      }
    }
    // at least one tree: pick one by the table's weights, on the highest
    // spot (bamboo or pines may already stand nearby; trees go over them)
    if (ntree == 0 && (opt.only == undefined || opt.only == "tree")) {
      var tw = ISLAND_SPRITES.filter(function(sp) { return isTree(sp[0]); });
      var sum = tw.reduce(function(a, sp) { return a + sp[1]; }, 0);
      var r = Math.random() * sum;
      var kind = tw[tw.length - 1][0];
      for (var k = 0; k < tw.length; k++) {
        r -= tw[k][1];
        if (r < 0) {
          kind = tw[k][0];
          break;
        }
      }
      var best = land.spots[0];
      for (var k = 1; k < land.spots.length; k++) {
        if (land.spots[k][1] > best[1]) {
          best = land.spots[k];
        }
      }
      trees += draw(kind, best[0]);
    }
    var reeds = "";
    for (var sd = -1; sd <= 1; sd += 2) {
      if (opt.reeds != undefined ? opt.reeds : Math.random() < ISLAND_REEDS) {
        reeds += Deco.reeds(x + sd * land.w * normRand(0.4, 0.5), y - 2, { hei: reedHei() * normRand(0.8, 1), wid: normRand(20, 40) });
      }
    }
    return { under: under, trees: trees, reeds: reeds };
  }
  // the whole island: ripples, land, sprites. The boulders go over the
  // sprites, so whatever grows on or behind them is rooted in them.
  // opt (for thumbnails): r, rocks (false: no shore rocks), only (draw just
  // this sprite; "tree": just the fallback tree; "none"), reeds, dry (no
  // ripples)
  function island(x, y, w, opt) {
    opt = opt || {};
    var rw = w + 80;
    var canv = opt.dry ? "" : water(x - rw / 2, y + 6, Math.random() * 100, { len: rw, clu: 3 });
    var land = islandLand(x, y, w, opt);
    var sp = islandSprites(land, opt);
    return canv + land.back + sp.under + sp.trees + land.front + sp.reeds;
  }

  // DECO: the far shoreline at the foot of the distant ranges. Its height is a
  // function of x alone, so lines from neighbouring chunks meet seamlessly.
  function horizon(x0, x1) {
    var hy = function(x) {
      // y ~262: the far shore, where the distant ranges' feet sit (it was 284,
      // below them, so the far mountains looked like they floated)
      return 262 + (Noise.noise(x * 0.002, 17) - 0.5) * 8;
    };
    var canv = "";
    var main = [];
    // exactly [x0, x1]: neighbouring chunks used to overlap by 24px, and the two
    // translucent strokes stacked into a darker dash at every seam
    for (var x = x0; x < x1; x += 8) {
      main.push([x, hy(x)]);
    }
    main.push([x1, hy(x1)]);
    canv += stroke(main, { col: "rgba(100,100,100,0.32)", wid: 1.4, noi: 0.4, fun: function() {
      return 1;
    } });
    // a few faint broken lines just below: light on the water
    for (var k = 0; k < 3; k++) {
      var x = x0 + Math.random() * 60;
      while (x < x1) {
        var len = normRand(30, 140);
        var seg2 = [];
        for (var u = x; u <= Math.min(x1, x + len); u += 8) {
          seg2.push([u, hy(u) + 4 + k * 4]);
        }
        if (seg2.length > 2) {
          canv += stroke(seg2, { col: "rgba(100,100,100," + (0.18 - k * 0.04).toFixed(2) + ")", wid: 1, noi: 0.5 });
        }
        x += len + normRand(40, 200);
      }
    }
    return canv;
  }

  function mountplanner(xmin, xmax) {
    function locmax(x, y, f, r) {
      var z0 = f(x, y);
      if (z0 <= 0.3) {
        return false;
      }
      for (var i = x - r; i < x + r; i++) {
        for (var j = y - r; j < y + r; j++) {
          if (f(i, j) > z0) {
            return false;
          }
        }
      }
      return true;
    }

    function chadd(r, mind) {
      mind = mind == undefined ? 10 : mind;
      for (var k = 0; k < reg.length; k++) {
        if (Math.abs(reg[k].x - r.x) < mind) {
          return false;
        }
      }
      console.log("+");
      reg.push(r);
      return true;
    }

    // DECO: scene balance (the originals were 0.55 / 480 / 0.01, which left
    // almost no open water, because each peak stacked a mountain every 30px
    // of depth). Now back at the original level and depth, with a mountain
    // every PEAK_ROW px of depth instead. Raise MOUNT_LEVEL for fewer ranges, lower
    // MOUNT_DEPTH to keep them farther back, lower ISLAND_ODDS for fewer
    // islands in the gaps.
    var MOUNT_LEVEL = 0.55;
    var MOUNT_DEPTH = 480;
    // chance per 5px of trying an island there (islandBlocked decides if it fits)
    var ISLAND_ODDS = 0.008;
    var PEAK_ROW = 60; // px of depth between a range's mountains (original 30)
    var PEAK_SPREAD = 500; // how far from its peak a mountain may sit (original)

    var reg = [];
    var samp = 0.03;
    var ns = function(x, y) {
      return Math.max(Noise.noise(x * samp) - MOUNT_LEVEL, 0) * 2;
    };
    var nns = function(x) {
      return 1 - Noise.noise(x * samp);
    };
    var nnns = function(x, y) {
      return Math.max(Noise.noise(x * samp * 2, 2) - 0.55, 0) * 2;
    };
    var yr = function(x) {
      return Noise.noise(x * 0.01, Math.PI);
    };

    var xstep = 5;
    var mwid = 300; // half-width marked as land in planmtx (mountains are 400-600 wide)
    for (var i = xmin; i < xmax; i += xstep) {
      var i1 = Math.floor(i / xstep);
      MEM.planmtx[i1] = MEM.planmtx[i1] || 0;
    }

    // DECO: like the original, each peak grows a whole range: one mountain
    // per row of depth from y 300 forward, each up to PEAK_SPREAD sideways
    // from the peak, drawn back to front so they layer into one massif. The
    // original used a row every 30px (8-16 mountains, which walled off whole
    // frames); this uses every PEAK_ROW px, about half as many.
    var peakmounts = function(i) {
      var ys = [];
      for (var j = 0; j < yr(i) * MOUNT_DEPTH; j += PEAK_ROW) {
        ys.push(300 + j);
      }
      for (var n = 0; n < ys.length; n++) {
        for (var t = 0; t < 6; t++) {
          var xof = i + normRand(-1, 1) * PEAK_SPREAD;
          var clash = reg.some(function(m) {
            return m.tag == "mount" && Math.abs(m.x - xof) < 150 && Math.abs(m.y - ys[n]) < 60;
          });
          if (!clash) {
            break;
          }
        }
        if (clash) {
          continue;
        }
        var r = { tag: "mount", x: xof, y: ys[n], h: ns(i, 0) };
        if (chadd(r)) {
          landAdd("mount", xof, ys[n]);
          for (var k = Math.floor((xof - mwid) / xstep); k < (xof + mwid) / xstep; k++) {
            MEM.planmtx[k] = (MEM.planmtx[k] || 0) + 1;
          }
        }
      }
    };
    // is any mountain peak within r of x? (pure noise, so it also sees the
    // peaks of chunks that haven't been planned yet)
    // x-ranges where a nearer mountain (drawn later, within 250px of depth)
    // stands in front of mountain m and would hide its foot
    var coverOf = function(m) {
      var cv = [];
      for (var k = 0; k < reg.length; k++) {
        var o = reg[k];
        if (o.tag == "mount" && o != m && o.y > m.y && o.y - m.y < 250 && Math.abs(o.x - m.x) < 500) {
          cv.push([o.x - 230, o.x + 230]);
        }
      }
      return cv;
    };
    var peaknear = function(x, r) {
      for (var p = Math.floor((x - r) / xstep) * xstep; p <= x + r; p += xstep) {
        if (locmax(p, 0, ns, 2)) {
          return true;
        }
      }
      return false;
    };
    // DECLUTTER: an island may not overlap another island at a nearby depth
    // (within 160px), in this chunk or an earlier one; a little edge overlap
    // is fine
    // would an island at (x, y), w wide, land on a mountain? Planned mountains
    // (this chunk and earlier ones, MEM.land) block it if their footprint
    // overlaps and they stand at or in front of 150px behind the island;
    // farther back ones are just scenery behind it. A peak past xmax has no
    // mountains yet, so its whole reach counts as blocked.
    var islandBlocked = function(x, y, w, xmax) {
      var hw = w * 0.45;
      var L = MEM.land || [];
      for (var k = 0; k < L.length; k++) {
        var l = L[k];
        if (l.kind == "mount" && l.y > y - 150 && Math.abs(l.x - x) < l.hw + hw) {
          return true;
        }
      }
      var reach = hw + PEAK_SPREAD + 260;
      for (var p = Math.max(xmax, Math.floor((x - reach) / xstep) * xstep); p <= x + reach; p += xstep) {
        if (locmax(p, 0, ns, 2)) {
          return true;
        }
      }
      return false;
    };
    var islandCrowded = function(x, y, w) {
      var L = MEM.land || [];
      var hw = w * 0.45 + 15;
      for (var k = 0; k < L.length; k++) {
        var l = L[k];
        if (l.kind == "island" && Math.abs(l.y - y) < 160 &&
            Math.abs(l.x - x) < (l.hw + hw) * 0.8) {
          return true;
        }
      }
      return false;
    };

    var j;
    for (var i = xmin; i < xmax; i += xstep) {
      if (locmax(i, 0, ns, 2)) {
        peakmounts(i);
      }
      if (Math.abs(i) % 1000 < Math.max(1, xstep - 1)) {
        var r = {
          tag: "distmount",
          x: i,
          y: 250 + Math.random() * 8, // foot (y + 0..24) lands on the horizon
          h: ns(i, j), // j is always undefined here (it was hoisted from the old island loop)
        };
        chadd(r);
      }
    }
    for (var k = 0; k < reg.length; k++) {
      if (reg[k].tag == "mount") {
        reg[k].cover = coverOf(reg[k]);
      }
    }
    console.log([xmin, xmax]);
    // DECO: islands (see island()) go on open water in front (y 640-685).
    // One may sit in front of a range, but not on a mountain at or near its
    // own depth (islandBlocked). Ranges to the right that aren't planned yet
    // are kept clear of by their noise peaks.
    for (var i = xmin; i < xmax; i += xstep) {
      if (Math.random() < ISLAND_ODDS) {
        var fw = islandWidth();
        var fx = i + normRand(-1, 1) * 150;
        var fy = normRand(640, 685);
        if (islandBlocked(fx, fy, fw, xmax) || islandCrowded(fx, fy, fw)) {
          continue;
        }
        var fm = { tag: "island", x: fx, y: fy, w: fw };
        if (chadd(fm)) {
          fm.land = landAdd("island", fx, fy, fw);
        }
      }
    }

    // DECO: water things (boats, ducks, ripples) are kept off land later, in
    // chunkloader, once the land around them is planned (MEM.held).
    // also keep spacing against items of earlier chunks (the old checks only
    // looked inside the current 512px chunk)
    var farFromChunks = function(tag, x, mind) {
      var L = MEM.chunks.concat(MEM.held || []);
      for (var k = 0; k < L.length; k++) {
        if (L[k].tag == tag && Math.abs(L[k].x - x) < mind) {
          return false;
        }
      }
      return true;
    };
    for (var i = xmin; i < xmax; i += xstep) {
      if (Math.random() < 0.2 && farFromChunks("boat", i, 400)) {
        chadd({ tag: "boat", x: i, y: 300 + Math.random() * 390 }, 400);
      }
    }

    // DECO: horizon line across every chunk, so the far shore never drops out
    reg.push({ tag: "horizon", x: xmin, y: -15000, w: xmax - xmin });

    // DECO: sky and water extras; spaced only against their own kind
    function tadd(r, mind) {
      if (!farFromChunks(r.tag, r.x, mind)) {
        return false;
      }
      for (var k = 0; k < reg.length; k++) {
        if (reg[k].tag == r.tag && Math.abs(reg[k].x - r.x) < mind) {
          return false;
        }
      }
      reg.push(r);
      return true;
    }
    for (var i = xmin; i < xmax; i += xstep) {
      if (Math.random() < 0.006) {
        tadd({ tag: "birds", x: i, y: 60 + Math.random() * 160 }, 300);
      }
      if (Math.random() < 0.012) {
        // y 650-690: the frame ends at 700, so lower clumps were cut off or hidden
        tadd({ tag: "shore", x: i, y: 650 + Math.random() * 40 }, 150);
      }
      if (Math.random() < 0.005) {
        tadd({ tag: "ducks", x: i, y: 420 + Math.random() * 260 }, 400);
      }
      if (MEM.planmtx[Math.floor(i / xstep)] == 0 && Math.random() < 0.006) {
        tadd({ tag: "ripples", x: i, y: 420 + Math.random() * 280 }, 250);
      }
      // a moon/sun every ~2700px (about one per footer-wide view); the old
      // "|i| % 3000 < step" test missed slots depending on the chunk grid
      if (Math.floor((i - 1350) / 2700) != Math.floor((i - 1350 - xstep) / 2700)) {
        tadd({ tag: "moon", x: i + normRand(-150, 150), y: 70 + Math.random() * 90 }, 10);
      }
    }

    return reg;
  }

  MEM = {
    canv: "",
    chunks: [],
    xmin: 0,
    xmax: 0,
    cwid: 512,
    cursx: 0,
    lasttick: 0,
    windx: 3000,
    windy: 800,
    planmtx: [],
  };

  function dummyloader(xmin, xmax) {
    for (var i = xmin; i < xmax; i += 200) {
      //MEM.chunks.push({tag:"?",x:i,y:100,canv:Tree.tree08(i,500,i)})
      //MEM.chunks.push({tag:"?",x:i,y:100,canv:Man.man(i,500)})
      //MEM.chunks.push({tag:"?",x:i,y:100,canv:Arch.arch01(i,500)})
      //MEM.chunks.push({tag:"?",x:i,y:100,canv:Arch.boat01(i,500)})
      MEM.chunks.push({
        tag: "?",
        x: i,
        y: 100,
        canv: Arch.arch02(i, 500, 0, { sto: 1, rot: Math.random() }),
      });
    }
  }

  function chunkloader(xmin, xmax) {
    var add = function(nch) {
      if (nch.canv.includes("NaN")) {
        console.log("gotcha:");
        console.log(nch.tag);
        nch.canv = nch.canv.replace(/NaN/g, -1000);
      }
      if (MEM.chunks.length == 0) {
        MEM.chunks.push(nch);
        return;
      } else {
        if (nch.y <= MEM.chunks[0].y) {
          MEM.chunks.unshift(nch);
          return;
        } else if (nch.y >= MEM.chunks[MEM.chunks.length - 1].y) {
          MEM.chunks.push(nch);
          return;
        } else {
          for (var j = 0; j < MEM.chunks.length - 1; j++) {
            if (MEM.chunks[j].y <= nch.y && nch.y <= MEM.chunks[j + 1].y) {
              MEM.chunks.splice(j + 1, 0, nch);
              return;
            }
          }
        }
      }
      console.log("EH?WTF!");
      console.log(MEM.chunks);
      console.log(nch);
    };

    while (xmax > MEM.xmax - MEM.cwid || xmin < MEM.xmin + MEM.cwid) {
      console.log("generating new chunk...");

      var plan;
      if (xmax > MEM.xmax - MEM.cwid) {
        plan = mountplanner(MEM.xmax, MEM.xmax + MEM.cwid);
        MEM.xmax = MEM.xmax + MEM.cwid;
      } else {
        plan = mountplanner(MEM.xmin - MEM.cwid, MEM.xmin);
        MEM.xmin = MEM.xmin - MEM.cwid;
      }

      for (var i = 0; i < plan.length; i++) {
        // DECO: water things wait (in MEM.held) until the land around them is
        // planned; see the flush below
        if (plan[i].tag == "boat" || plan[i].tag == "ducks" || plan[i].tag == "ripples" || plan[i].tag == "shore") {
          MEM.held = MEM.held || [];
          MEM.held.push(plan[i]);
          continue;
        }
        if (plan[i].tag == "mount") {
          add({
            tag: plan[i].tag,
            x: plan[i].x,
            y: plan[i].y,
            canv: Mount.mountain(plan[i].x, plan[i].y, i * 2 * Math.random(), { cover: plan[i].cover }),
            //{col:function(x){return "rgba(100,100,100,"+(0.5*Math.random()*plan[i].y/MEM.windy)+")"}}),
          });
          add({
            tag: plan[i].tag,
            x: plan[i].x,
            y: plan[i].y - 10000,
            canv: water(plan[i].x, plan[i].y, i * 2),
          });
          if (Math.random() < 0.3) {
            // mist across the lower slopes, drawn just after this mountain
            add({
              tag: "mist",
              x: plan[i].x,
              y: plan[i].y + 0.5,
              canv: Deco.mist(plan[i].x + normRand(-100, 100), plan[i].y - normRand(20, 90), {}),
            });
          }
        } else if (plan[i].tag == "island") {
          add({
            tag: "island",
            x: plan[i].x,
            y: plan[i].y,
            canv: island(plan[i].x, plan[i].y, plan[i].w),
          });
        } else if (plan[i].tag == "distmount") {
          add({
            tag: plan[i].tag,
            x: plan[i].x,
            y: plan[i].y,
            canv: Mount.distMount(plan[i].x, plan[i].y, Math.random() * 100, {
              hei: 150,
              len: randChoice([500, 1000, 1500]),
            }),
          });
        } else if (plan[i].tag == "birds") {
          add({
            tag: plan[i].tag,
            x: plan[i].x,
            y: 5000, // drawn over the mountains
            canv: Deco.birds(plan[i].x, plan[i].y, {}),
          });
        } else if (plan[i].tag == "moon") {
          // one moon per scene: skip if another is already nearby
          var near = MEM.chunks.some(function(c) {
            return c.tag == "moon" && Math.abs(c.x - plan[i].x) < 2000;
          });
          if (near) {
            continue;
          }
          add({
            tag: plan[i].tag,
            x: plan[i].x,
            y: -20000, // behind everything
            canv: Deco.moon(plan[i].x, plan[i].y, {}),
          });
        } else if (plan[i].tag == "horizon") {
          add({
            tag: plan[i].tag,
            x: plan[i].x,
            y: plan[i].y, // behind everything, so mountains cover it
            canv: horizon(plan[i].x, plan[i].x + plan[i].w),
          });
        } else if (plan[i].tag == "redcirc") {
          add({
            tag: plan[i].tag,
            x: plan[i].x,
            y: plan[i].y,
            canv:
              "<circle cx='" +
              plan[i].x +
              "' cy='" +
              plan[i].y +
              "' r='20' stroke='black' fill='red' />",
          });
        } else if (plan[i].tag == "greencirc") {
          add({
            tag: plan[i].tag,
            x: plan[i].x,
            y: plan[i].y,
            canv:
              "<circle cx='" +
              plan[i].x +
              "' cy='" +
              plan[i].y +
              "' r='20' stroke='black' fill='green' />",
          });
        }
        // add ({
        //   x: plan[i].x,
        //   y: plan[i].y,
        //   canv:"<circle cx='"+plan[i].x+"' cy='"+plan[i].y+"' r='20' stroke='black' fill='red' />"
        // })
      }

      var held = [];
      for (var k = 0; k < (MEM.held || []).length; k++) {
        var w = MEM.held[k];
        if (w.x - 600 < MEM.xmin || w.x + 600 > MEM.xmax) {
          held.push(w);
          continue;
        }
        if (w.tag == "shore") {
          // reeds and lotus at the bottom edge: dropped where an island is
          if (!landAt(w.x, w.y) && !landAt(w.x + 60, w.y)) {
            var r = Math.random();
            var sc = "";
            if (r < 0.7) {
              sc += Deco.reeds(w.x, w.y, { hei: reedHei() });
            }
            if (r > 0.55) {
              sc += Deco.lotus(w.x + normRand(30, 90), w.y + normRand(4, 14), { sca: FIG });
            }
            add({ tag: w.tag, x: w.x, y: w.y, canv: sc });
          }
          continue;
        }
        var yr = { boat: [300, 690], ducks: [420, 680], ripples: [420, 700] }[w.tag];
        for (var t = 0; t < 4 && landAt(w.x, w.y); t++) {
          w.y = yr[0] + Math.random() * (yr[1] - yr[0]);
        }
        if (landAt(w.x, w.y)) {
          continue; // no open water here
        }
        if (w.tag == "boat") {
          add({
            tag: w.tag,
            x: w.x,
            y: w.y,
            canv: Arch.boat01(w.x, w.y, Math.random(), {
              // SCALE: boatman ~22px at the front, like island figures
              // (was y/800: 48px)
              sca: (w.y / 800) * FIG * 1.1,
              fli: randChoice([true, false]),
            }),
          });
        } else if (w.tag == "ripples") {
          // faint ripple lines so open stretches read as water
          add({
            tag: w.tag,
            x: w.x,
            y: w.y - 10000,
            canv: water(w.x, w.y, k, {
              len: normRand(300, 650),
              clu: 3 + Math.floor(Math.random() * 4),
              stag: true,
            }),
          });
        } else {
          add({
            tag: w.tag,
            x: w.x,
            y: w.y,
            canv: Deco.ducks(w.x, w.y, { sca: (w.y / 700) * FIG * 1.1 }),
          });
        }
      }
      MEM.held = held;
    }
  }

  function chunkrender(xmin, xmax) {
    MEM.canv = "";

    for (var i = 0; i < MEM.chunks.length; i++) {
      if (MEM.hide && MEM.hide[MEM.chunks[i].tag]) {
        continue; // switched off on the page: still planned, so nothing else moves
      }
      if (
        xmin - MEM.cwid < MEM.chunks[i].x &&
        MEM.chunks[i].x < xmax + MEM.cwid
      ) {
        MEM.canv += MEM.chunks[i].canv;
      }
    }
  }

  // DECO: name seal, fixed to the bottom-right corner of the view. Drawn once
  // at (0, 0) and moved into place each update.
  function sealSVG() {
    if (MEM.seal == undefined) {
      MEM.seal = Deco.seal(0, 0, {});
    }
    var zoom = 1.142;
    var sx = MEM.cursx + MEM.windx / zoom - 70;
    var sy = MEM.windy / zoom - 40;
    return "<g transform='translate(" + sx + "," + sy + ")'>" + MEM.seal + "</g>";
  }
