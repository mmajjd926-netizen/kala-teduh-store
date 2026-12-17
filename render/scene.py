"""Procedural ceramics for the demo store. Every shape, glaze and light is defined in this file; no external assets.
python scene.py <out_dir> <px> <samples> <job> [job...]     job = slug:glaze:view | hero:day:wide ..."""
import bpy, sys, math, random, os
from mathutils import Vector, noise
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
OUT, PX, SPP, JOBS = A[0], int(A[1]), int(A[2]), A[3:]

def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)

GLAZE = {  # base, roughness, speckle strength
    'celadon': ('#86B3A0', .16, .25), 'cobalt': ('#1B3C9C', .14, .10), 'porcelain': ('#EDEDE6', .18, .05),
    'persimmon': ('#B93A12', .2, .25), 'ink': ('#1C2326', .32, .15), 'sand': ('#CBB48C', .42, .8),
    'butter': ('#E6B84A', .2, .3), 'moss': ('#4F6238', .3, .5),
}

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = SPP
    s.render.threads_mode = 'FIXED'; s.render.threads = int(os.environ.get('THREADS', '3'))
    s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .02
    try: s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception as e: print('NO DENOISER', e); s.cycles.use_denoising = False
    s.cycles.max_bounces = 6; s.view_settings.view_transform = 'AgX'
    try: s.view_settings.look = 'AgX - Medium High Contrast'
    except Exception as e: print('look', e)
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'
    return s

def glaze(name, foot=.06, rim=None, seed=0):
    """Glaze over raw clay: the foot stays unglazed with a wavy line; iron speckle; a thin toasted rim."""
    base, rough, spk = GLAZE[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n['Principled BSDF']; b.inputs['Coat Weight'].default_value = .5; b.inputs['Coat Roughness'].default_value = .08
    tc = n.new('ShaderNodeTexCoord'); sep = n.new('ShaderNodeSeparateXYZ'); l.new(tc.outputs['Object'], sep.inputs[0])
    nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 2.2; l.new(tc.outputs['Object'], nz.inputs['Vector'])
    # tone variation
    mix0 = n.new('ShaderNodeMix'); mix0.data_type = 'RGBA'
    c = lin(base); mix0.inputs[6].default_value = tuple(x * .8 for x in c[:3]) + (1,)
    mix0.inputs[7].default_value = tuple(min(1, x * 1.14 + .01) for x in c[:3]) + (1,)
    l.new(nz.outputs['Fac'], mix0.inputs[0])
    # speckle
    vo = n.new('ShaderNodeTexNoise'); vo.inputs['Scale'].default_value = 38; vo.inputs['Detail'].default_value = 1
    l.new(tc.outputs['Object'], vo.inputs['Vector'])
    r = n.new('ShaderNodeMapRange'); r.inputs[1].default_value = .68; r.inputs[2].default_value = .74; r.inputs[4].default_value = spk
    l.new(vo.outputs['Fac'], r.inputs[0])
    mix1 = n.new('ShaderNodeMix'); mix1.data_type = 'RGBA'; mix1.inputs[7].default_value = lin('#3A2A1E')
    l.new(r.outputs[0], mix1.inputs[0]); l.new(mix0.outputs[2], mix1.inputs[6])
    # clay foot: mask = z < foot + wobble
    add = n.new('ShaderNodeMath'); add.operation = 'MULTIPLY_ADD'; add.inputs[1].default_value = .05; add.inputs[2].default_value = foot - .025
    l.new(nz.outputs['Fac'], add.inputs[0])
    lt = n.new('ShaderNodeMapRange'); l.new(sep.outputs['Z'], lt.inputs[0]); l.new(add.outputs[0], lt.inputs[1])
    ad2 = n.new('ShaderNodeMath'); ad2.inputs[1].default_value = .008; l.new(add.outputs[0], ad2.inputs[0]); l.new(ad2.outputs[0], lt.inputs[2])
    # only the outside foot is bare: upward-facing surfaces (the inside of a bowl) are always glazed
    ge = n.new('ShaderNodeNewGeometry'); sn = n.new('ShaderNodeSeparateXYZ'); l.new(ge.outputs['Normal'], sn.inputs[0])
    up = n.new('ShaderNodeMapRange'); up.inputs[1].default_value = .35; up.inputs[2].default_value = .5; l.new(sn.outputs['Z'], up.inputs[0])
    mx = n.new('ShaderNodeMath'); mx.operation = 'MAXIMUM'; l.new(lt.outputs[0], mx.inputs[0]); l.new(up.outputs[0], mx.inputs[1]); lt = mx
    mix2 = n.new('ShaderNodeMix'); mix2.data_type = 'RGBA'; mix2.inputs[6].default_value = lin('#B08A68')
    l.new(lt.outputs[0], mix2.inputs[0]); l.new(mix1.outputs[2], mix2.inputs[7])
    last = mix2
    if rim:
        rr = n.new('ShaderNodeMapRange'); rr.inputs[1].default_value = rim - .035; rr.inputs[2].default_value = rim; rr.inputs[4].default_value = .55
        l.new(sep.outputs['Z'], rr.inputs[0]); mix3 = n.new('ShaderNodeMix'); mix3.data_type = 'RGBA'; mix3.inputs[7].default_value = lin('#7A4A2A')
        l.new(rr.outputs[0], mix3.inputs[0]); l.new(last.outputs[2], mix3.inputs[6]); last = mix3
    l.new(last.outputs[2], b.inputs['Base Color'])
    mr = n.new('ShaderNodeMapRange'); mr.inputs[3].default_value = .85; mr.inputs[4].default_value = rough
    l.new(lt.outputs[0], mr.inputs[0]); l.new(mr.outputs[0], b.inputs['Roughness'])
    cw = n.new('ShaderNodeMath'); cw.operation = 'MULTIPLY'; cw.inputs[1].default_value = .5; l.new(lt.outputs[0], cw.inputs[0]); l.new(cw.outputs[0], b.inputs['Coat Weight'])
    # throwing rings + orange peel
    w = n.new('ShaderNodeTexWave'); w.bands_direction = 'Z'; w.inputs['Scale'].default_value = 5; w.inputs['Distortion'].default_value = 1.2
    l.new(tc.outputs['Object'], w.inputs['Vector'])
    bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .045; bp.inputs['Distance'].default_value = .05
    l.new(w.outputs['Fac'], bp.inputs['Height']); l.new(bp.outputs[0], b.inputs['Normal'])
    return m

def plain(color, rough=.6, emit=0, name='plain', sss=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(color); b.inputs['Roughness'].default_value = rough
    if emit: b.inputs['Emission Color'].default_value = lin(color); b.inputs['Emission Strength'].default_value = emit
    if sss: b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (.3, .15, .06)
    return m

def wood(c1='#B98A56', c2='#8A5C32'):
    m = plain(c1, .5); n, l = m.node_tree.nodes, m.node_tree.links
    t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 3; mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 12, 12)
    tc = n.new('ShaderNodeTexCoord'); l.new(tc.outputs['Object'], mp.inputs[0]); l.new(mp.outputs[0], t.inputs['Vector'])
    x = n.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.inputs[6].default_value = lin(c1); x.inputs[7].default_value = lin(c2)
    l.new(t.outputs['Fac'], x.inputs[0]); l.new(x.outputs[2], n['Principled BSDF'].inputs['Base Color']); return m

def smooth(P, k=8):
    out = []
    for i in range(len(P) - 1):
        p0, p1, p2, p3 = P[max(i-1, 0)], P[i], P[i+1], P[min(i+2, len(P)-1)]
        for j in range(k):
            t = j / k
            out.append(tuple(.5 * (2*b + (c-a)*t + (2*a-5*b+4*c-d)*t*t + (3*b-a-3*c+d)*t**3) for a, b, c, d in zip(p0, p1, p2, p3)))
    return out + [P[-1]]

def obj(name, verts, faces, mat, sm=True):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); me.materials.append(mat)
    if sm:
        for p in me.polygons: p.use_smooth = True
    return o

def lathe(name, outer, t, mat, open_top=True, seg=160, wob=.004, seed=1, facets=0):
    """Revolve a smoothed outer profile; hollow it with wall thickness t and a rounded lip."""
    o = smooth(outer); P = [(0, o[0][1])] + [(o[0][0] * .6, o[0][1])] + o
    if open_top:
        r, z = o[-1]
        for a in range(1, 7):
            th = math.pi * a / 7; P.append((r - t/2 + t/2 * math.cos(th), z + t/2 * math.sin(th)))
        inner = [(max(rr - t, .0), zz) for rr, zz in reversed(o) if zz > o[0][1] + t * 1.3 and rr - t > .01]
        P += inner + [(inner[-1][0] * .6, o[0][1] + t * 1.15), (0, o[0][1] + t * 1.1)]
    else: P += [(0, o[-1][1])] if o[-1][0] > 1e-4 else []
    V, F = [], []; n = len(P)
    for i in range(seg):
        a = 2 * math.pi * i / seg
        for r, z in P:
            w = 1 + wob * noise.noise(Vector((math.cos(a) * 1.3, math.sin(a) * 1.3, z * 1.5 + seed * 9)))*3
            if facets and z > outer[0][1] + .05:
                k = math.pi / facets; w *= .45 + .55 * math.cos(k) / math.cos((a % (2*k)) - k)
            V.append((r * w * math.cos(a), r * w * math.sin(a), z))
    for i in range(seg):
        j = (i + 1) % seg
        for k in range(n - 1):
            F.append((i*n+k, j*n+k, j*n+k+1, i*n+k+1))
    ob = obj(name, V, F, mat)
    import bmesh
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free()
    return ob

def tube(name, pts, rad, mat, flat=1.0):
    """Bevelled curve; rad is a number or a list of radii per point."""
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = 1; c.bevel_resolution = 8; c.resolution_u = 16; c.use_fill_caps = True
    s = c.splines.new('BEZIER'); s.bezier_points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        q = s.bezier_points[i]; q.co = p; q.handle_left_type = q.handle_right_type = 'AUTO'; q.radius = rad[i] if isinstance(rad, (list, tuple)) else rad
    o = bpy.data.objects.new(name, c); bpy.context.collection.objects.link(o); c.materials.append(mat); return o

def ball(name, loc, r, mat, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=r, location=loc); o = bpy.context.object
    o.scale = scale; bpy.ops.object.shade_smooth(); o.data.materials.append(mat); o.name = name; return o

def box(name, loc, size, mat, bevel=.02, rot=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=(0, 0, rot)); o = bpy.context.object; o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 4; o.data.materials.append(mat); return o

def group(objs, loc=(0, 0, 0), rot=0, sc=1):
    e = bpy.data.objects.new('g', None); bpy.context.collection.objects.link(e)
    for o in objs: o.parent = e
    e.location = loc; e.rotation_euler[2] = rot; e.scale = (sc,) * 3; return e

def twig(mat, buds, base, seed, h=1.5, n=3):
    R = random.Random(seed); out = []
    for _ in range(n):
        a = R.uniform(-2.8, .4); lean = R.uniform(.15, .5); p = [Vector(base)]
        for i in range(1, 6):
            f = i / 5; p.append(Vector((base[0] + math.cos(a) * lean * f**1.5 * h + R.uniform(-.04, .04), base[1] + math.sin(a) * .3 * lean * f * h, base[2] + h * f * R.uniform(.92, 1.02))))
        out.append(tube('twig', [tuple(x) for x in p], [.016, .014, .012, .01, .008, .005], mat))
        for i in range(2, 6):
            for s in (-1, 1):
                if R.random() < .85:
                    q = p[i] + Vector((s * R.uniform(.03, .09), R.uniform(-.05, .05), R.uniform(-.05, .05)))
                    out.append(tube('st', [tuple(p[i]), tuple(q)], .005, mat)); out.append(ball('bud', q, R.uniform(.03, .05), buds, (1, 1, 1.25)))
    return out

# ---------- products ----------
def mug(g):
    m = glaze(g, .1, .98); b = lathe('mug', [(.36, 0), (.41, .03), (.43, .2), (.435, .6), (.43, .95)], .045, m)
    h = tube('h', [(.40, 0, .78), (.60, 0, .80), (.72, 0, .62), (.66, 0, .38), (.41, 0, .24)], [.055, .05, .05, .05, .06], m); return [b, h]
def tumbler(g):
    m = glaze(g, .08, None); return [lathe('a', [(.28, 0), (.33, .05), (.36, .4), (.39, .95)], .035, m, facets=10)] + [group([lathe('b', [(.28, 0), (.33, .05), (.35, .3), (.37, .62)], .035, glaze('porcelain', .08), facets=10, seed=3)], (.8, -.22, 0), .3)]
def teapot(g):
    m = glaze(g, .06); b = lathe('pot', [(.38, 0), (.52, .05), (.72, .3), (.70, .56), (.50, .78), (.30, .84)], .04, m)
    lid = lathe('lid', [(.33, .84), (.34, .87), (.26, .93), (.1, .96), (.001, .965)], .03, m, open_top=False); k = ball('k', (0, 0, 1.02), .075, glaze(g, -1), (1, 1, .85))
    sp = tube('spout', [(.60, 0, .34), (.84, 0, .50), (.94, 0, .72), (1.04, 0, .86)], [.15, .105, .075, .062], m)
    w = wood(); ha = [(-.46, 0, .74)] + [(-.5 * math.cos(math.pi * t / 8) , 0, .92 + .62 * math.sin(math.pi * t / 8)) for t in range(1, 8)] + [(.46, 0, .74)]
    return [b, lid, k, sp, tube('cane', ha, .034, w)]
def dripper(g):
    m = glaze(g, -1, None); c = lathe('cone', [(.16, 1.02), (.24, 1.12), (.40, 1.36), (.56, 1.62)], .035, m, seed=4)
    pl = lathe('pl', [(.2, .99), (.50, .99), (.52, 1.015), (.5, 1.04), (.2, 1.05)], .02, m, open_top=False)
    h = tube('h', [(.40, 0, 1.46), (.66, 0, 1.5), (.72, 0, 1.3), (.60, 0, 1.14), (.28, 0, 1.17)], .042, m)
    return [c, pl, h, lathe('cup', [(.34, 0), (.40, .03), (.44, .3), (.44, .97)], .04, glaze('porcelain' if g != 'porcelain' else 'celadon', .1))]
def ramen(g):
    m = glaze(g, .1, .72); b = lathe('bowl', [(.30, 0), (.32, .07), (.36, .09), (.68, .32), (.86, .70)], .045, m); w = wood('#5A3520', '#2E1A10')
    c = [tube('c', [(-1.0, -.28 + d, .775), (.95, .1 + d * .5, .795)], [.016, .03], w) for d in (0, .1)]; return [b] + c
def plates(g):
    o = []; z = 0
    for r, gl in ((1.0, g), (.78, 'porcelain' if g != 'porcelain' else 'celadon')):
        o.append(group([lathe('p', [(r * .6, 0), (r * .62, .04), (r * .9, .075), (r, .14)], .035, glaze(gl, .03, .155), seed=r)], (0, 0, z))); z += .085
    o.append(group([lathe('b', [(.2, 0), (.22, .04), (.38, .16), (.46, .36)], .035, glaze(g, .05, .37))], (.0, 0, z - .01))); return o
def pebbles(g):
    o = []
    for (x, y, s, gl, sx) in ((-.5, .1, 1, g, 1.15), (.38, .34, .8, 'porcelain' if g != 'porcelain' else 'celadon', 1.0), (.26, -.48, .64, 'butter' if g != 'butter' else 'cobalt', 1.2)):
        d = lathe('d', [(.3, 0), (.36, .02), (.5, .1), (.55, .21)], .04, glaze(gl, .03), wob=.02, seed=x * 7); d.scale = (sx, 1, 1); o.append(group([d], (x, y, 0), x * 3, s))
    return o
def bottle(g):
    m = glaze(g, .1, 1.62); b = lathe('v', [(.26, 0), (.34, .04), (.43, .35), (.36, .75), (.15, 1.05), (.105, 1.35), (.16, 1.6)], .035, m)
    return [b] + twig(plain('#4A3526', .8), plain('#C8502A', .5), (0, 0, 1.3), 5, 1.25, 3)
def moonjar(g): return [lathe('m', [(.30, 0), (.36, .05), (.70, .38), (.78, .72), (.66, 1.12), (.38, 1.38), (.33, 1.42), (.34, 1.5)], .045, glaze(g, .05), wob=.008)]
def ring(g):
    m = glaze(g, .07); bpy.ops.mesh.primitive_torus_add(major_radius=.52, minor_radius=.19, major_segments=160, minor_segments=64, location=(0, 0, .76), rotation=(math.pi / 2, 0, .0))
    t = bpy.context.object; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); bpy.ops.object.shade_smooth(); t.data.materials.append(m)
    f = lathe('foot', [(.24, 0), (.25, .03), (.2, .1), (.16, .16)], .02, m, open_top=False); n = lathe('neck', [(.12, 1.36), (.115, 1.5), (.10, 1.62), (.14, 1.76)], .03, m)
    return [t, f, n] + twig(plain('#6B5A3A', .8), plain('#E6C56A', .6), (0, 0, 1.5), 11, .95, 2)
def candle(g, lit=True):
    m = glaze(g, .08); b = lathe('c', [(.36, 0), (.42, .03), (.44, .3), (.43, .66)], .045, m); wax = lathe('wax', [(.384, .42), (.386, .5), (.3, .505), (.001, .5)], .02, plain('#F3E7CF', .45, sss=.4), open_top=False)
    o = [b, wax, tube('wick', [(0, 0, .49), (.004, 0, .6)], .008, plain('#1A1210', .9))]
    if lit:
        o.append(lathe('fl', [(.001, .575), (.034, .63), (.03, .70), (.001, .83)], .01, plain('#FFB347', .5, 14), open_top=False, wob=0))
        L = bpy.data.lights.new('fl', 'POINT'); L.energy = 9; L.color = (1, .55, .2); L.shadow_soft_size = .05; q = bpy.data.objects.new('fl', L); q.location = (0, 0, .78); bpy.context.collection.objects.link(q); o.append(q)
    return o
def lamp(g, power=1):
    m = glaze(g, .06); b = lathe('base', [(.40, 0), (.44, .04), (.36, .12), (.15, .36), (.12, .75), (.15, 1.02)], .03, m, open_top=False)
    sm = plain('#FFE2B0', .4, 1.5 * power, sss=.2); s = lathe('shade', [(.74, .98), (.76, 1.04), (.66, 1.3), (.38, 1.52), (.001, 1.58)], .03, m, open_top=False)
    under = lathe('u', [(.12, .985), (.70, .975), (.72, .98)], .01, sm, open_top=False)
    L = bpy.data.lights.new('l', 'AREA'); L.shape = 'DISK'; L.size = 1.1; L.energy = 11 * power; L.color = (1, .72, .42); q = bpy.data.objects.new('l', L); q.location = (0, 0, .95); bpy.context.collection.objects.link(q)
    return [b, s, under, q]
def incense(g):
    m = glaze(g, .02); d = lathe('d', [(.5, 0), (.56, .02), (.66, .07), (.69, .15)], .04, m, wob=.006); b = ball('b', (.18, 0, .13), .12, glaze('porcelain' if g != 'porcelain' else 'cobalt', -1), (1, 1, .8))
    return [d, b, tube('st', [(.18, 0, .18), (-.34, .05, 1.25)], .012, plain('#5B3A22', .9)), ball('em', (-.342, .05, 1.256), .016, plain('#FF5A1E', .5, 8))]
def gift(g):
    k = plain('#C99F6E', .85); r = plain('#1B3C9C', .5); o = [box('bx', (-.36, .3, .5), (1.15, 1.0, 1.0), k, .015), box('lid', (-.36, .3, 1.03), (1.2, 1.05, .16), k, .015), box('r1', (-.36, .3, .56), (.14, 1.07, 1.13), r, .004), box('r2', (-.36, .3, .56), (1.22, .14, 1.13), r, .004)]
    for s in (-1, 1): o.append(tube('bow', [(-.36, .3, 1.13), (-.36 + s * .2, .26, 1.32), (-.36 + s * .36, .3, 1.24), (-.36 + s * .2, .33, 1.14), (-.36, .3, 1.13)], [.02, .05, .06, .05, .02], r))
    return o + [group(mug(g), (.62, -.32, 0), -.5, .92)]

P = dict(pagi=mug, embun=tumbler, ambang=teapot, seduh=dripper, hujan=ramen, bulan=plates, kerikil=pebbles, angin=bottle, dal=moonjar, cincin=ring, senja=candle, jamur=lamp, asap=incense, hadiah=gift)
ROT = dict(pagi=-.55, ambang=-.35, seduh=-.5, cincin=-.35, asap=-.3, hadiah=.0)

def area(loc, size, e, color=(1, 1, 1), look=(0, 0, .5)):
    L = bpy.data.lights.new('a', 'AREA'); L.energy = e; L.size = size; L.color = color; o = bpy.data.objects.new('a', L); o.location = loc
    o.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(o); return o
def world(c, s):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = lin(c); w.node_tree.nodes['Background'].inputs[1].default_value = s
def bounds(objs):
    bpy.context.view_layer.update(); pts = []
    for o in objs:
        if o.type in ('MESH', 'CURVE'): pts += [o.matrix_world @ Vector(c) for c in o.bound_box]
    return pts
def camera(az, el, pts, lens=85, margin=1.12, fstop=0, shift=0, zoom=1, target=None):
    s = bpy.context.scene; c = bpy.data.cameras.new('c'); c.lens = lens; o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); s.camera = o
    d = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); bpy.context.view_layer.update()
    R = o.matrix_world.to_3x3(); rx, ry = R @ Vector((1, 0, 0)), R @ Vector((0, 1, 0)); half = math.tan(c.angle / 2); ctr = sum(pts, Vector()) / len(pts); dist = 6
    for _ in range(12):
        P0 = ctr + d * dist; pr = [((p - P0).dot(rx) / -(p - P0).dot(d), (p - P0).dot(ry) / -(p - P0).dot(d)) for p in pts]
        x0, x1, y0, y1 = min(a for a, _ in pr), max(a for a, _ in pr), min(b for _, b in pr), max(b for _, b in pr)
        ctr += rx * ((x0 + x1) / 2 * dist) + ry * ((y0 + y1) / 2 * dist); dist *= max(x1 - x0, y1 - y0) / 2 * margin / half
    if target: ctr = Vector(target)
    o.location = ctr + d * dist / zoom
    if fstop: c.dof.use_dof = True; c.dof.aperture_fstop = fstop; c.dof.focus_distance = dist / zoom - .5
    return o

def product(slug, g, view):
    s = reset(); objs = P[slug](g); root = group(objs, rot=ROT.get(slug, 0)); pts = bounds([o for o in bpy.data.objects])
    s.render.resolution_x = s.render.resolution_y = PX
    bpy.ops.mesh.primitive_plane_add(size=40); fl = bpy.context.object
    if view == 'main': fl.is_shadow_catcher = True; s.render.film_transparent = True
    else: fl.data.materials.append(plain({'celadon': '#C9D8D0', 'cobalt': '#C3CBE0', 'porcelain': '#CBD6D1', 'persimmon': '#E6CDBF', 'ink': '#C4CBC9', 'sand': '#DAD2C2', 'butter': '#E8DCBB', 'moss': '#CDD3C0'}[g], .9))
    world('#E8F0F2', .55); area((-3.2, -2.2, 4.2), 2.6, 270, (1, .97, .93)); area((3.4, 1.8, 2.6), 1.6, 125, (.9, .95, 1)); area((.4, -4.5, 1.2), 2, 35)
    if view == 'main': camera(0, .24, pts)
    elif view == 'top': camera(.45, .95, pts, margin=1.14)
    else:
        hi = max(p.z for p in pts); camera(-.5, .42, pts, zoom=1.75, fstop=3.5, target=(sum(p.x for p in pts) / len(pts) * .5, 0, hi * .62))

def hero(mode, shape):
    s = reset(); wide = shape == 'wide'; s.render.resolution_x, s.render.resolution_y = (PX, PX * 9 // 16) if wide else (PX, PX * 9 // 10)
    s.cycles.samples = SPP * 2; night = mode == 'night'
    wall = '#12312C' if night else '#BFD3C9'; bg = plain(wall, .95)
    V, F = [], []; prof = [(-9, 0), (1.6, 0)] + [(1.6 + 1.4 * math.sin(a * math.pi / 24), 1.4 - 1.4 * math.cos(a * math.pi / 24)) for a in range(1, 13)] + [(3.0, 12)]
    for x in (-25, 25): V += [(x, y, z) for y, z in prof]
    k = len(prof); F = [(i, i + 1, k + i + 1, k + i) for i in range(k - 1)]; obj('cyc', V, F, bg)
    pa = plain('#1D4A42' if night else '#A9C4B7', .9); pb = plain('#24409A' if not night else '#1A2F78', .85); pc = plain('#D2562B', .85)
    def cyl(x, y, r, h, m):
        bpy.ops.mesh.primitive_cylinder_add(vertices=128, radius=r, depth=h, location=(x, y, h / 2)); o = bpy.context.object; b = o.modifiers.new('b', 'BEVEL'); b.width = .02; b.segments = 3; bpy.ops.object.shade_smooth(); o.data.materials.append(m)
    X = 0
    cyl(-1.45, .5, .95, .55, pa); box('slab', (.35, .75, .5), (1.75, 1.2, 1.0), pb, .02); cyl(1.95, .35, .8, .3, pc)
    group(moonjar('porcelain'), (.32, .75, 1.0), 0, 1.0); group(teapot('celadon'), (-1.45, .45, .55), -.45, .92); group(lamp('persimmon', 3.6 if night else .5), (1.95, .35, .3), 0, 1.0)
    group(mug('cobalt'), (-.42, -.75, 0), -.6, .8); group(candle('butter', True), (.68, -.7, 0), 0, .72); group(incense('ink'), (1.55, -1.1, 0), .3, .62); group(ring('cobalt') if 0 else bottle('ink'), (-2.55, .9, 0), 0, 1.12)
    group(tumbler('celadon')[:1], (-1.3, -.95, 0), 0, .62)
    if night: world('#3A5F78', .5); area((-5, -2, 5), 2.2, 330, (.5, .68, 1)); area((5, -2, 5), 2, 110, (.6, .75, 1))
    else: world('#E8F0F2', .6); area((-5.5, -3.2, 6), 1.2, 900, (1, .93, .82)); area((5, -3, 3), 3, 90, (.85, .93, 1))
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); s.camera = o
    if wide: c.lens = 45; loc, tgt = (-.5, -12.6, 2.9), (-1.95, 0, 1.25)
    else: c.lens = 62; c.sensor_fit = 'HORIZONTAL'; loc, tgt = (.0, -12.6, 2.9), (-.22, 0, 1.12); c.lens = 72
    o.location = loc; o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); c.dof.use_dof = True; c.dof.focus_distance = 12.4; c.dof.aperture_fstop = 1.4

for j in JOBS:
    f = os.path.join(OUT, j.replace(':', '_') + '.png')
    if os.path.exists(f): continue
    a, b, v = j.split(':'); (hero if a == 'hero' else lambda m, sh: product(a, m, sh))(b, v)
    bpy.context.scene.render.filepath = f; bpy.ops.render.render(write_still=True); print('DONE', j, flush=True)
