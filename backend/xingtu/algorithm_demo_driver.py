"""Self-contained child-process sys.settrace driver source for Hot100 algorithm demos."""

_DRIVER_SOURCE = r'''"""Generated per-run Hot100 algorithm-demo driver (separate interpreter)."""
import json
import os
import sys
import time
import traceback
import types
from collections import deque, OrderedDict

BASE = os.path.dirname(os.path.abspath(__file__))
SOLUTION_FILE = '<solution>'
EVENT_LIMIT = 8000
EVENT_BYTES = 2500000
DEPTH_LIMIT = 8
LIST_LIMIT = 200
DICT_LIMIT = 200
STR_LIMIT = 240


class _Sink:
    def write(self, value):
        return len(str(value))

    def flush(self):
        return None

    def isatty(self):
        return False

    @property
    def encoding(self):
        return 'utf-8'


OUT, ERR = _Sink(), _Sink()


class ListNode:
    def __init__(self, val=0, next=None):
        self.val, self.next = val, next


class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val, self.left, self.right = val, left, right


class Node:
    def __init__(self, val=0, next=None, random=None):
        self.val, self.next, self.random = val, next, random


def chain(values):
    head = None
    for value in reversed(values):
        head = ListNode(value, head)
    return head


def tree_from_list(values):
    if not values or values[0] is None:
        return None
    root = TreeNode(values[0])
    queue = deque([root])
    index = 1
    while queue and index < len(values):
        node = queue.popleft()
        if index < len(values):
            value = values[index]
            index += 1
            if value is not None:
                node.left = TreeNode(value)
                queue.append(node.left)
        if index < len(values):
            value = values[index]
            index += 1
            if value is not None:
                node.right = TreeNode(value)
                queue.append(node.right)
    return root


def find_tree_node(root, value):
    queue = deque([root])
    seen = 0
    while queue:
        node = queue.popleft()
        if node is None:
            continue
        seen += 1
        if seen > 20000:
            break
        if getattr(node, 'val', None) == value:
            return node
        queue.append(getattr(node, 'left', None))
        queue.append(getattr(node, 'right', None))
    return None


def cycle_head(values, pos):
    nodes = [ListNode(value) for value in values]
    for left, right in zip(nodes, nodes[1:]):
        left.next = right
    if nodes and type(pos) is int and 0 <= pos < len(nodes):
        nodes[-1].next = nodes[pos]
    return (nodes[0] if nodes else None), nodes


def intersection_build(values_a, values_b, skip_a, skip_b):
    if (type(skip_a) is int and type(skip_b) is int and 0 <= skip_a < len(values_a)
            and 0 <= skip_b < len(values_b) and values_a[skip_a:] == values_b[skip_b:]):
        shared = chain(values_a[skip_a:])
        head_a = chain(values_a[:skip_a])
        head_b = chain(values_b[:skip_b])
        if head_a is None:
            head_a = shared
        else:
            tail = head_a
            while tail.next:
                tail = tail.next
            tail.next = shared
        if head_b is None:
            head_b = shared
        else:
            tail = head_b
            while tail.next:
                tail = tail.next
            tail.next = shared
        return head_a, head_b, shared
    return chain(values_a), chain(values_b), None


def random_list(values):
    nodes = [Node(item[0] if isinstance(item, (list, tuple)) else item) for item in values]
    for left, right in zip(nodes, nodes[1:]):
        left.next = right
    for node, item in zip(nodes, values):
        raw = item[1] if isinstance(item, (list, tuple)) and len(item) > 1 else None
        if type(raw) is int and 0 <= raw < len(nodes):
            node.random = nodes[raw]
    return (nodes[0] if nodes else None)


def level_order(root):
    if root is None:
        return []
    result = []
    queue = deque([root])
    seen = 0
    while queue:
        node = queue.popleft()
        seen += 1
        if seen > 20000:
            raise ValueError('返回的树节点过多或存在环')
        if node is None:
            result.append(None)
            continue
        result.append(getattr(node, 'val', None))
        queue.append(getattr(node, 'left', None))
        queue.append(getattr(node, 'right', None))
    while result and result[-1] is None:
        result.pop()
    return result


def linked_values(head):
    result = []
    seen = set()
    while head is not None:
        if id(head) in seen:
            raise ValueError('返回的链表存在环，无法序列化')
        seen.add(id(head))
        result.append(getattr(head, 'val', None))
        head = getattr(head, 'next', None)
        if len(result) > 20000:
            raise ValueError('返回的链表过长')
    return result


def random_values(head):
    nodes, seen = [], set()
    while head is not None:
        if id(head) in seen:
            raise ValueError('返回的链表存在环，无法序列化')
        seen.add(id(head))
        nodes.append(head)
        head = getattr(head, 'next', None)
        if len(nodes) > 20000:
            raise ValueError('返回的链表过长')
    index = {id(node): position for position, node in enumerate(nodes)}
    result = []
    for node in nodes:
        target = getattr(node, 'random', None)
        result.append([getattr(node, 'val', None), index.get(id(target)) if target is not None else None])
    return result


def sanitize(value):
    if isinstance(value, float) and (value != value or value in (float('inf'), float('-inf'))):
        return str(value)
    return value


def serialize(value, scalar_node=False):
    if value is None or isinstance(value, (bool, int, str)):
        return value
    if isinstance(value, float):
        return sanitize(value)
    if isinstance(value, (list, tuple)):
        return [serialize(item) for item in value]
    if isinstance(value, dict):
        return {str(key): serialize(item) for key, item in value.items()}
    if hasattr(value, 'random') and hasattr(value, 'next'):
        return random_values(value)
    if hasattr(value, 'left') or hasattr(value, 'right'):
        return getattr(value, 'val', None) if scalar_node else level_order(value)
    if hasattr(value, 'next') and hasattr(value, 'val'):
        return linked_values(value)
    if hasattr(value, 'val'):
        return serialize(getattr(value, 'val', None))
    return {'__unserializable__': type(value).__name__}


def format_error(error):
    text = ''.join(traceback.format_exception(type(error), error, error.__traceback__))
    lines = [line for line in text.strip().splitlines() if line.strip()]
    if len(lines) > 18:
        lines = lines[:6] + ['…'] + lines[-8:]
    return '\n'.join(lines)[-4000:]


# ---------------------------------------------------------------------------
# JSON-safe local-state snapshots (bounded depth/length, stable ordering)
# ---------------------------------------------------------------------------

class _Skip:
    pass


SKIP = _Skip()


def snapshot_linked(head):
    values, seen, node, cycle = [], set(), head, False
    while node is not None:
        if id(node) in seen:
            cycle = True
            break
        seen.add(id(node))
        values.append(getattr(node, 'val', None))
        node = getattr(node, 'next', None)
        if len(values) >= LIST_LIMIT:
            break
    return {'__type__': 'ListNode', 'values': values, 'cycle': cycle}


def snapshot_random(head):
    nodes, seen, node, cycle = [], set(), head, False
    while node is not None:
        if id(node) in seen:
            cycle = True
            break
        seen.add(id(node))
        nodes.append(node)
        node = getattr(node, 'next', None)
        if len(nodes) >= LIST_LIMIT:
            break
    index = {id(item): position for position, item in enumerate(nodes)}
    values = []
    for item in nodes:
        target = getattr(item, 'random', None)
        values.append([getattr(item, 'val', None),
                       index.get(id(target)) if target is not None else None])
    return {'__type__': 'Node', 'values': values, 'cycle': cycle}


def snapshot_tree(root):
    if root is None:
        return None
    result = []
    queue = deque([root])
    seen = 0
    while queue:
        node = queue.popleft()
        seen += 1
        if seen > 20000:
            break
        if node is None:
            result.append(None)
            continue
        result.append(getattr(node, 'val', None))
        if len(result) >= LIST_LIMIT:
            result.append('…')
            break
        queue.append(getattr(node, 'left', None))
        queue.append(getattr(node, 'right', None))
    while result and result[-1] is None:
        result.pop()
    return {'__type__': 'TreeNode', 'values': result}


def snapshot(value, depth=0):
    if value is None or isinstance(value, (bool, int, str)):
        if isinstance(value, str) and len(value) > STR_LIMIT:
            return value[:STR_LIMIT] + '…'
        return value
    if isinstance(value, float):
        return sanitize(value)
    if depth >= DEPTH_LIMIT:
        return '…'
    if isinstance(value, OrderedDict):
        items = list(value.items())[:DICT_LIMIT]
        pairs = []
        for key, item in items:
            plain_key = key if isinstance(key, (str, int, float, bool)) or key is None else str(key)
            pairs.append([plain_key, snapshot(item, depth + 1)])
        return pairs
    if isinstance(value, deque):
        items = [snapshot(item, depth + 1) for item in list(value)[:LIST_LIMIT]]
        if len(value) > LIST_LIMIT:
            items.append('…共 %d 项' % len(value))
        return items
    if isinstance(value, (list, tuple)):
        items = [snapshot(item, depth + 1) for item in list(value)[:LIST_LIMIT]]
        if len(value) > LIST_LIMIT:
            items.append('…共 %d 项' % len(value))
        return items
    if isinstance(value, dict):
        try:
            keys = sorted(value.keys(), key=lambda key: str(key))
        except Exception:
            keys = list(value.keys())
        keys = keys[:DICT_LIMIT]
        result = {}
        for key in keys:
            try:
                result[str(key)] = snapshot(value[key], depth + 1)
            except Exception:
                result[str(key)] = '<无法读取>'
        if len(value) > DICT_LIMIT:
            result['…'] = '共 %d 项' % len(value)
        return result
    if isinstance(value, (set, frozenset)):
        try:
            items = sorted(value)
        except TypeError:
            try:
                items = sorted(value, key=lambda item: repr(item))
            except Exception:
                items = list(value)
        listed = [snapshot(item, depth + 1) for item in items[:LIST_LIMIT]]
        if len(value) > LIST_LIMIT:
            listed.append('…共 %d 项' % len(value))
        return listed
    if isinstance(value, types.ModuleType) or isinstance(value, type):
        return SKIP
    if isinstance(value, (types.FunctionType, types.BuiltinFunctionType, types.MethodType)):
        return SKIP
    if isinstance(value, Node):
        return snapshot_random(value)
    if isinstance(value, TreeNode):
        return snapshot_tree(value)
    if isinstance(value, ListNode):
        return snapshot_linked(value)
    try:
        attributes = vars(value)
    except TypeError:
        return '<%s>' % type(value).__name__
    result = {'__type__': type(value).__name__}
    for name, item in list(attributes.items())[:30]:
        if str(name).startswith('__'):
            continue
        try:
            result[str(name)] = snapshot(item, depth + 1)
        except Exception:
            result[str(name)] = '<无法读取>'
    return result


def snapshot_instance(instance):
    try:
        attributes = vars(instance)
    except TypeError:
        return {}
    result = {}
    for name in sorted(attributes.keys()):
        if str(name).startswith('__'):
            continue
        try:
            result[str(name)] = snapshot(attributes[name], 1)
        except Exception:
            result[str(name)] = '<无法读取>'
    return result


TRY = {'on': False}
TRACE = {'steps': [], 'size': 0, 'truncated': False, 'snapshotTruncated': False}


def frame_depth(frame):
    depth = 0
    parent = frame.f_back
    while parent is not None and parent.f_code.co_filename == SOLUTION_FILE:
        depth += 1
        parent = parent.f_back
    return depth


def snapshot_locals(frame):
    values = {}
    for name, value in frame.f_locals.items():
        if name in ('self', '_') or name.startswith('__') or name.startswith('.') or name.startswith('<'):
            continue
        try:
            item = snapshot(value)
        except BaseException:
            continue
        if item is SKIP:
            continue
        values[name] = item
    return values


def record(step):
    if not TRY['on']:
        return
    if len(TRACE['steps']) >= EVENT_LIMIT or TRACE['size'] >= EVENT_BYTES:
        TRACE['truncated'] = True
        return
    try:
        encoded = json.dumps(step, ensure_ascii=False)
    except (TypeError, ValueError):
        TRACE['snapshotTruncated'] = True
        return
    TRACE['size'] += len(encoded)
    TRACE['steps'].append(step)


def tracer(frame, event, arg):
    if frame.f_code.co_filename != SOLUTION_FILE:
        return None
    if event == 'call':
        return tracer
    if event == 'line':
        try:
            state = snapshot_locals(frame)
        except BaseException:
            state = {}
        record({'line': int(frame.f_lineno), 'depth': frame_depth(frame), 'state': state})
    elif event == 'return':
        try:
            state = snapshot_locals(frame)
        except BaseException:
            state = {}
        try:
            returned = serialize(arg)
        except BaseException:
            returned = '<无法序列化>'
            TRACE['snapshotTruncated'] = True
        record({'line': int(frame.f_lineno), 'depth': frame_depth(frame),
                'state': state, 'returned': returned})
    return tracer


def materialize(case):
    context = {'shared': None}
    args = []
    for spec in case['args']:
        kind = spec['kind']
        if kind == 'raw':
            args.append(spec.get('value'))
        elif kind == 'linked':
            args.append(chain(spec.get('value') or []))
        elif kind == 'list_of_linked':
            args.append([chain(item or []) for item in (spec.get('value') or [])])
        elif kind == 'tree':
            args.append(tree_from_list(spec.get('value') or []))
        elif kind == 'random_list':
            args.append(random_list(spec.get('value') or []))
        elif kind == 'tree_ref':
            args.append(find_tree_node(args[spec.get('fromArg', 0)], spec.get('value')))
        elif kind == 'cycle_head':
            head, nodes = cycle_head(spec.get('value') or [], spec.get('pos'))
            context['cycle_nodes'] = nodes
            args.append(head)
        elif kind == 'intersection_a':
            head_a, head_b, shared = intersection_build(
                spec.get('value') or [], spec.get('other') or [],
                spec.get('skipA'), spec.get('skipB'))
            context['shared'] = shared
            args.extend([head_a, head_b])
        elif kind == 'intersection_b':
            continue
        else:
            raise ValueError('未知的样例参数类型：' + str(kind))
    return args, context


def _bounded(value):
    try:
        encoded = json.dumps(value, ensure_ascii=False)
    except (TypeError, ValueError):
        return str(value)[:8000]
    if len(encoded) > 8000:
        return '…（结果超过 8000 字符，已截断）'
    return value


def run_solve(payload, namespace):
    started = time.perf_counter()
    solution_class = namespace.get('Solution')
    if not callable(solution_class):
        return {'fatal': '未在官方参考代码中找到 class Solution。'}
    case = payload['cases'][0]
    try:
        args, context = materialize(case)
        solution = solution_class()
        TRACE['steps'] = []
        TRACE['size'] = 0
        TRACE['truncated'] = False
        TRACE['snapshotTruncated'] = False
        TRY['on'] = True
        previous = sys.gettrace()
        sys.settrace(tracer)
        try:
            result = getattr(solution, payload['method'])(*args)
        finally:
            sys.settrace(previous)
            TRY['on'] = False
        mode = case.get('mode', 'literal')
        if mode == 'cycle-index':
            if result is None:
                actual = {'index': None, 'value': None}
            else:
                nodes = context.get('cycle_nodes') or []
                position = next((i for i, node in enumerate(nodes) if node is result), None)
                actual = {'index': position, 'value': getattr(result, 'val', None)}
        elif mode == 'intersection':
            if result is None:
                actual = {'isNull': True, 'isTarget': False, 'value': None}
            else:
                actual = {'isNull': False, 'isTarget': result is context.get('shared'),
                          'value': getattr(result, 'val', None)}
        else:
            if result is None and case.get('mutate'):
                result = args[case['mutate']['argIndex']]
            actual = serialize(result, scalar_node=bool(case.get('scalarNode')))
        return {
            'actual': _bounded(actual),
            'steps': TRACE['steps'],
            'traceTruncated': TRACE['truncated'],
            'snapshotTruncated': TRACE['snapshotTruncated'],
            'durationMs': round((time.perf_counter() - started) * 1000, 2),
        }
    except BaseException as error:
        return {'error': format_error(error),
                'durationMs': round((time.perf_counter() - started) * 1000, 2)}


def run_design(payload, namespace):
    started = time.perf_counter()
    class_name = payload.get('className')
    cls = namespace.get(class_name) if isinstance(class_name, str) else None
    if not callable(cls):
        return {'fatal': '未在官方参考代码中找到设计类 ' + str(class_name)}
    try:
        instance = cls(*(payload.get('ctorArgs') or []), **(payload.get('ctorKwargs') or {}))
    except BaseException as error:
        return {'error': format_error(error),
                'durationMs': round((time.perf_counter() - started) * 1000, 2)}
    steps = []
    for operation in payload.get('operations') or []:
        name = operation.get('method')
        method = getattr(instance, name, None)
        if not callable(method):
            return {'error': '设计类缺少样例所需的方法：' + str(name)}
        args = operation.get('args') or []
        kwargs = operation.get('kwargs') or {}
        try:
            returned = method(*args, **kwargs)
        except BaseException as error:
            return {'error': format_error(error),
                    'durationMs': round((time.perf_counter() - started) * 1000, 2)}
        try:
            plain = snapshot(returned, 1)
        except BaseException:
            plain = str(returned)[:240]
        steps.append({'method': name, 'args': args, 'kwargs': kwargs,
                      'returned': plain, 'state': snapshot_instance(instance)})
    return {'steps': steps, 'durationMs': round((time.perf_counter() - started) * 1000, 2)}


def write_result(value):
    with open(os.path.join(BASE, 'result.json'), 'w', encoding='utf-8') as handle:
        json.dump(value, handle, ensure_ascii=False)


def main():
    sys.stdout, sys.stderr = OUT, ERR
    try:
        with open(os.path.join(BASE, 'payload.json'), encoding='utf-8') as handle:
            payload = json.load(handle)
        with open(os.path.join(BASE, 'user_code.py'), encoding='utf-8') as handle:
            source = handle.read()
    except BaseException as error:
        write_result({'fatal': '读取运行计划失败：' + format_error(error)})
        return
    namespace = {'ListNode': ListNode, 'TreeNode': TreeNode, 'Node': Node, '__name__': 'solution'}
    import typing
    namespace.update({name: value for name, value in vars(typing).items() if not name.startswith('_')})
    started = time.perf_counter()
    try:
        exec(compile(source, SOLUTION_FILE, 'exec'), namespace)
    except BaseException as error:
        write_result({'compileError': format_error(error),
                      'durationMs': round((time.perf_counter() - started) * 1000, 2)})
        return
    mode = payload.get('mode') or 'solve'
    if mode == 'design':
        result = run_design(payload, namespace)
    else:
        result = run_solve(payload, namespace)
    result.setdefault('durationMs', round((time.perf_counter() - started) * 1000, 2))
    write_result(result)


main()
'''
