#!/usr/bin/env node
import { createRequire as __drillmasterRequire } from 'node:module'; const require = __drillmasterRequire(import.meta.url);
import {
  ACCEPTED_ARTIFACTS,
  BASELINE_WINDOW,
  BUILT_IN_STEP,
  COUNTED_MEASURES,
  COUNTED_MEASURE_NAMES,
  DELIVER_LINE,
  FIRST_VERSION_COUNTING_TOKENS,
  GATE_REVIEW_KIND,
  GATE_TOOL,
  GateKind,
  ITEM_MOVES,
  InvalidAnswer,
  InvalidArtifact,
  InvalidKey,
  InvalidReference,
  JudgedMeasure,
  LABELS_REVIEW_KIND,
  LabelsNeeded,
  MAX_ARTIFACT_BYTES,
  MEASURE_COLORS,
  OLD_TOOL_NAMES,
  ONE_ITEM_PER_SESSION,
  OWNER_WORDS_REVIEW_KIND,
  PolicyRule,
  READ_ONLY_TOOLS,
  Refused,
  RepositoryConflict,
  RepositoryPublisher,
  ReviewerFailure,
  SKIP_REVIEW_KIND,
  STEP_NOT_RECORDED,
  SessionHoldsItem,
  SkipDecider,
  TAKE_UP_TOOLS,
  ToolCapture,
  UPGRADE_SKILL,
  UnavailableReviewer,
  UpdateLevel,
  WORK_ITEM_ID_PATTERN,
  WorkItemLabel,
  WorkflowDocument,
  WorkflowQueryError,
  _enum,
  _null,
  abandonedItemsWithKey,
  abandonedLine,
  addBuckets,
  applyEvent,
  array,
  atStep,
  averageMeasure,
  boolean,
  buildGatePrompt,
  buildLabelsPrompt,
  buildOwnerWordsPrompt,
  buildSkipPrompt,
  bumpVersion,
  cannotServeReason,
  canonicalJson,
  changedLabels,
  claimInfoFile,
  compareVersions,
  conditionInWords,
  conditionText,
  costOfBucket,
  countsOf,
  currentMeasureName,
  currentToolName,
  custom,
  decideSkip,
  deliverWorkItem,
  deliveryCounts,
  describeLabelsOf,
  describeMove,
  describeUpdate,
  describeWait,
  discriminatedUnion,
  eventFolder,
  eventsOfWorkItem,
  external_exports,
  extractFirstJsonObject,
  findOrStartProjectServer,
  findRule,
  findVersion,
  findWorkItemByTokenHash,
  firstApplyingPosition,
  firstClosingOf,
  foldState,
  gitBlobId,
  guidFromSeed,
  handInGate,
  heldBecause,
  heldItemOf,
  heldNameOf,
  holdingOf,
  inSession,
  intersection,
  isArtifactName,
  isCountedMeasure,
  isLongPrompt,
  isOldCondition,
  isOldToolName,
  isOpen,
  isPublishMoment,
  isStagingEvent,
  isTokenRecord,
  isUpgradeCommand,
  iso_exports,
  itemJoiningStartRecord,
  itemLine,
  itemsWithMeasure,
  judgedMeasuresOf,
  keyHolders,
  labelConditionOf,
  labelNameOf,
  labelRecordsOf,
  labelValuesOf,
  labelsNeededEvent,
  labelsOf,
  labelsOfInputs,
  labelsReportedEvent,
  labelsWaitedFor,
  lastItemsWithMeasure,
  lastMoveOf,
  lastStepOf,
  literal,
  looseObject,
  measureDeliveredItems,
  measureJudgementEventsOf,
  moveOn,
  nameOf,
  namedLabelsOf,
  namesOfTool,
  newGuid,
  nextPosition,
  nodeClaimPorts,
  nodeWatchPorts,
  number,
  object,
  openItemsWithKey,
  optional,
  outsideSessionStages,
  ownerWordsIn,
  parseCondition,
  parseNewKey,
  parsePipeline,
  parseRef,
  parseTitle,
  parseWorkflowZero,
  partsOfReplies,
  patchOfLabels,
  pinNotice,
  pinStanding,
  pinnedVersion,
  portsFromEnv,
  preprocess,
  questionKeyOf,
  readArtifactFromWorkFolder,
  readGateAnswer,
  readLabelsAnswer,
  readOwnerWordsAnswer,
  readSkipAnswer,
  readUndecidedReasons,
  record,
  recordReport,
  refOfGuid,
  refuseIfSessionHolds,
  registerFold,
  rejectionsByRule,
  removeInfoFileOf,
  renameLabel,
  replay,
  repositoryOptionsFromEnv,
  requestSkip,
  resolveRef,
  resumeLine,
  runPipeline,
  safeParse,
  sameKey,
  sessionStagesOf,
  sessionsLastActive,
  splitMeasureByLabel,
  startRecordsOf,
  startWalk,
  stepAt,
  stepGuidAt,
  stepKeyOf,
  stepName,
  stepPosition,
  stepUnchanged,
  string,
  summaryOf,
  toSemver,
  tokenMeasuresOf,
  tokensByItem,
  totalTokens,
  tracedToolPattern,
  transcriptKey,
  union,
  unknown,
  upgradeProject,
  viewWorkflow,
  waitingForLabelsOf,
  waitsOnOwner,
  watchClaim,
  whereItemIs,
  whyInAdvanceDoesNotCount,
  withBuiltInStep,
  withLabels,
  withTrace,
  withoutWorkItemId,
  wordsOfTrace,
  workReportsOf,
  workTracesOf,
  workflowForReading,
  workflowOfWorkItem,
  writtenBeforeMeasuresWereJudged,
  zeroTokens
} from "./chunk-SRMTBD6Q.js";
import {
  VERSION,
  __commonJS,
  __toESM,
  defaultFolderOf,
  projectKey,
  projectServerInfoFile,
  projectToServe,
  readArtifactsAllowed,
  requestJson,
  runningProjectServer,
  runningProjectServerOf
} from "./chunk-T7LFIQDG.js";

// node_modules/ajv/dist/compile/codegen/code.js
var require_code = __commonJS({
  "node_modules/ajv/dist/compile/codegen/code.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.regexpCode = exports.getEsmExportName = exports.getProperty = exports.safeStringify = exports.stringify = exports.strConcat = exports.addCodeArg = exports.str = exports._ = exports.nil = exports._Code = exports.Name = exports.IDENTIFIER = exports._CodeOrName = void 0;
    var _CodeOrName = class {
    };
    exports._CodeOrName = _CodeOrName;
    exports.IDENTIFIER = /^[a-z$_][a-z$_0-9]*$/i;
    var Name = class extends _CodeOrName {
      constructor(s) {
        super();
        if (!exports.IDENTIFIER.test(s))
          throw new Error("CodeGen: name must be a valid identifier");
        this.str = s;
      }
      toString() {
        return this.str;
      }
      emptyStr() {
        return false;
      }
      get names() {
        return { [this.str]: 1 };
      }
    };
    exports.Name = Name;
    var _Code = class extends _CodeOrName {
      constructor(code) {
        super();
        this._items = typeof code === "string" ? [code] : code;
      }
      toString() {
        return this.str;
      }
      emptyStr() {
        if (this._items.length > 1)
          return false;
        const item = this._items[0];
        return item === "" || item === '""';
      }
      get str() {
        var _a;
        return (_a = this._str) !== null && _a !== void 0 ? _a : this._str = this._items.reduce((s, c) => `${s}${c}`, "");
      }
      get names() {
        var _a;
        return (_a = this._names) !== null && _a !== void 0 ? _a : this._names = this._items.reduce((names, c) => {
          if (c instanceof Name)
            names[c.str] = (names[c.str] || 0) + 1;
          return names;
        }, {});
      }
    };
    exports._Code = _Code;
    exports.nil = new _Code("");
    function _(strs, ...args) {
      const code = [strs[0]];
      let i = 0;
      while (i < args.length) {
        addCodeArg(code, args[i]);
        code.push(strs[++i]);
      }
      return new _Code(code);
    }
    exports._ = _;
    var plus = new _Code("+");
    function str(strs, ...args) {
      const expr = [safeStringify(strs[0])];
      let i = 0;
      while (i < args.length) {
        expr.push(plus);
        addCodeArg(expr, args[i]);
        expr.push(plus, safeStringify(strs[++i]));
      }
      optimize(expr);
      return new _Code(expr);
    }
    exports.str = str;
    function addCodeArg(code, arg) {
      if (arg instanceof _Code)
        code.push(...arg._items);
      else if (arg instanceof Name)
        code.push(arg);
      else
        code.push(interpolate(arg));
    }
    exports.addCodeArg = addCodeArg;
    function optimize(expr) {
      let i = 1;
      while (i < expr.length - 1) {
        if (expr[i] === plus) {
          const res = mergeExprItems(expr[i - 1], expr[i + 1]);
          if (res !== void 0) {
            expr.splice(i - 1, 3, res);
            continue;
          }
          expr[i++] = "+";
        }
        i++;
      }
    }
    function mergeExprItems(a, b) {
      if (b === '""')
        return a;
      if (a === '""')
        return b;
      if (typeof a == "string") {
        if (b instanceof Name || a[a.length - 1] !== '"')
          return;
        if (typeof b != "string")
          return `${a.slice(0, -1)}${b}"`;
        if (b[0] === '"')
          return a.slice(0, -1) + b.slice(1);
        return;
      }
      if (typeof b == "string" && b[0] === '"' && !(a instanceof Name))
        return `"${a}${b.slice(1)}`;
      return;
    }
    function strConcat(c1, c2) {
      return c2.emptyStr() ? c1 : c1.emptyStr() ? c2 : str`${c1}${c2}`;
    }
    exports.strConcat = strConcat;
    function interpolate(x) {
      return typeof x == "number" || typeof x == "boolean" || x === null ? x : safeStringify(Array.isArray(x) ? x.join(",") : x);
    }
    function stringify(x) {
      return new _Code(safeStringify(x));
    }
    exports.stringify = stringify;
    function safeStringify(x) {
      return JSON.stringify(x).replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
    }
    exports.safeStringify = safeStringify;
    function getProperty(key) {
      return typeof key == "string" && exports.IDENTIFIER.test(key) ? new _Code(`.${key}`) : _`[${key}]`;
    }
    exports.getProperty = getProperty;
    function getEsmExportName(key) {
      if (typeof key == "string" && exports.IDENTIFIER.test(key)) {
        return new _Code(`${key}`);
      }
      throw new Error(`CodeGen: invalid export name: ${key}, use explicit $id name mapping`);
    }
    exports.getEsmExportName = getEsmExportName;
    function regexpCode(rx) {
      return new _Code(rx.toString());
    }
    exports.regexpCode = regexpCode;
  }
});

// node_modules/ajv/dist/compile/codegen/scope.js
var require_scope = __commonJS({
  "node_modules/ajv/dist/compile/codegen/scope.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.ValueScope = exports.ValueScopeName = exports.Scope = exports.varKinds = exports.UsedValueState = void 0;
    var code_1 = require_code();
    var ValueError = class extends Error {
      constructor(name) {
        super(`CodeGen: "code" for ${name} not defined`);
        this.value = name.value;
      }
    };
    var UsedValueState;
    (function(UsedValueState2) {
      UsedValueState2[UsedValueState2["Started"] = 0] = "Started";
      UsedValueState2[UsedValueState2["Completed"] = 1] = "Completed";
    })(UsedValueState || (exports.UsedValueState = UsedValueState = {}));
    exports.varKinds = {
      const: new code_1.Name("const"),
      let: new code_1.Name("let"),
      var: new code_1.Name("var")
    };
    var Scope = class {
      constructor({ prefixes, parent } = {}) {
        this._names = {};
        this._prefixes = prefixes;
        this._parent = parent;
      }
      toName(nameOrPrefix) {
        return nameOrPrefix instanceof code_1.Name ? nameOrPrefix : this.name(nameOrPrefix);
      }
      name(prefix) {
        return new code_1.Name(this._newName(prefix));
      }
      _newName(prefix) {
        const ng = this._names[prefix] || this._nameGroup(prefix);
        return `${prefix}${ng.index++}`;
      }
      _nameGroup(prefix) {
        var _a, _b;
        if (((_b = (_a = this._parent) === null || _a === void 0 ? void 0 : _a._prefixes) === null || _b === void 0 ? void 0 : _b.has(prefix)) || this._prefixes && !this._prefixes.has(prefix)) {
          throw new Error(`CodeGen: prefix "${prefix}" is not allowed in this scope`);
        }
        return this._names[prefix] = { prefix, index: 0 };
      }
    };
    exports.Scope = Scope;
    var ValueScopeName = class extends code_1.Name {
      constructor(prefix, nameStr) {
        super(nameStr);
        this.prefix = prefix;
      }
      setValue(value, { property, itemIndex }) {
        this.value = value;
        this.scopePath = (0, code_1._)`.${new code_1.Name(property)}[${itemIndex}]`;
      }
    };
    exports.ValueScopeName = ValueScopeName;
    var line = (0, code_1._)`\n`;
    var ValueScope = class extends Scope {
      constructor(opts) {
        super(opts);
        this._values = {};
        this._scope = opts.scope;
        this.opts = { ...opts, _n: opts.lines ? line : code_1.nil };
      }
      get() {
        return this._scope;
      }
      name(prefix) {
        return new ValueScopeName(prefix, this._newName(prefix));
      }
      value(nameOrPrefix, value) {
        var _a;
        if (value.ref === void 0)
          throw new Error("CodeGen: ref must be passed in value");
        const name = this.toName(nameOrPrefix);
        const { prefix } = name;
        const valueKey = (_a = value.key) !== null && _a !== void 0 ? _a : value.ref;
        let vs = this._values[prefix];
        if (vs) {
          const _name = vs.get(valueKey);
          if (_name)
            return _name;
        } else {
          vs = this._values[prefix] = /* @__PURE__ */ new Map();
        }
        vs.set(valueKey, name);
        const s = this._scope[prefix] || (this._scope[prefix] = []);
        const itemIndex = s.length;
        s[itemIndex] = value.ref;
        name.setValue(value, { property: prefix, itemIndex });
        return name;
      }
      getValue(prefix, keyOrRef) {
        const vs = this._values[prefix];
        if (!vs)
          return;
        return vs.get(keyOrRef);
      }
      scopeRefs(scopeName, values = this._values) {
        return this._reduceValues(values, (name) => {
          if (name.scopePath === void 0)
            throw new Error(`CodeGen: name "${name}" has no value`);
          return (0, code_1._)`${scopeName}${name.scopePath}`;
        });
      }
      scopeCode(values = this._values, usedValues, getCode) {
        return this._reduceValues(values, (name) => {
          if (name.value === void 0)
            throw new Error(`CodeGen: name "${name}" has no value`);
          return name.value.code;
        }, usedValues, getCode);
      }
      _reduceValues(values, valueCode, usedValues = {}, getCode) {
        let code = code_1.nil;
        for (const prefix in values) {
          const vs = values[prefix];
          if (!vs)
            continue;
          const nameSet = usedValues[prefix] = usedValues[prefix] || /* @__PURE__ */ new Map();
          vs.forEach((name) => {
            if (nameSet.has(name))
              return;
            nameSet.set(name, UsedValueState.Started);
            let c = valueCode(name);
            if (c) {
              const def = this.opts.es5 ? exports.varKinds.var : exports.varKinds.const;
              code = (0, code_1._)`${code}${def} ${name} = ${c};${this.opts._n}`;
            } else if (c = getCode === null || getCode === void 0 ? void 0 : getCode(name)) {
              code = (0, code_1._)`${code}${c}${this.opts._n}`;
            } else {
              throw new ValueError(name);
            }
            nameSet.set(name, UsedValueState.Completed);
          });
        }
        return code;
      }
    };
    exports.ValueScope = ValueScope;
  }
});

// node_modules/ajv/dist/compile/codegen/index.js
var require_codegen = __commonJS({
  "node_modules/ajv/dist/compile/codegen/index.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.or = exports.and = exports.not = exports.CodeGen = exports.operators = exports.varKinds = exports.ValueScopeName = exports.ValueScope = exports.Scope = exports.Name = exports.regexpCode = exports.stringify = exports.getProperty = exports.nil = exports.strConcat = exports.str = exports._ = void 0;
    var code_1 = require_code();
    var scope_1 = require_scope();
    var code_2 = require_code();
    Object.defineProperty(exports, "_", { enumerable: true, get: function() {
      return code_2._;
    } });
    Object.defineProperty(exports, "str", { enumerable: true, get: function() {
      return code_2.str;
    } });
    Object.defineProperty(exports, "strConcat", { enumerable: true, get: function() {
      return code_2.strConcat;
    } });
    Object.defineProperty(exports, "nil", { enumerable: true, get: function() {
      return code_2.nil;
    } });
    Object.defineProperty(exports, "getProperty", { enumerable: true, get: function() {
      return code_2.getProperty;
    } });
    Object.defineProperty(exports, "stringify", { enumerable: true, get: function() {
      return code_2.stringify;
    } });
    Object.defineProperty(exports, "regexpCode", { enumerable: true, get: function() {
      return code_2.regexpCode;
    } });
    Object.defineProperty(exports, "Name", { enumerable: true, get: function() {
      return code_2.Name;
    } });
    var scope_2 = require_scope();
    Object.defineProperty(exports, "Scope", { enumerable: true, get: function() {
      return scope_2.Scope;
    } });
    Object.defineProperty(exports, "ValueScope", { enumerable: true, get: function() {
      return scope_2.ValueScope;
    } });
    Object.defineProperty(exports, "ValueScopeName", { enumerable: true, get: function() {
      return scope_2.ValueScopeName;
    } });
    Object.defineProperty(exports, "varKinds", { enumerable: true, get: function() {
      return scope_2.varKinds;
    } });
    exports.operators = {
      GT: new code_1._Code(">"),
      GTE: new code_1._Code(">="),
      LT: new code_1._Code("<"),
      LTE: new code_1._Code("<="),
      EQ: new code_1._Code("==="),
      NEQ: new code_1._Code("!=="),
      NOT: new code_1._Code("!"),
      OR: new code_1._Code("||"),
      AND: new code_1._Code("&&"),
      ADD: new code_1._Code("+")
    };
    var Node = class {
      optimizeNodes() {
        return this;
      }
      optimizeNames(_names, _constants) {
        return this;
      }
    };
    var Def = class extends Node {
      constructor(varKind, name, rhs) {
        super();
        this.varKind = varKind;
        this.name = name;
        this.rhs = rhs;
      }
      render({ es5, _n }) {
        const varKind = es5 ? scope_1.varKinds.var : this.varKind;
        const rhs = this.rhs === void 0 ? "" : ` = ${this.rhs}`;
        return `${varKind} ${this.name}${rhs};` + _n;
      }
      optimizeNames(names, constants) {
        if (!names[this.name.str])
          return;
        if (this.rhs)
          this.rhs = optimizeExpr(this.rhs, names, constants);
        return this;
      }
      get names() {
        return this.rhs instanceof code_1._CodeOrName ? this.rhs.names : {};
      }
    };
    var Assign = class extends Node {
      constructor(lhs, rhs, sideEffects) {
        super();
        this.lhs = lhs;
        this.rhs = rhs;
        this.sideEffects = sideEffects;
      }
      render({ _n }) {
        return `${this.lhs} = ${this.rhs};` + _n;
      }
      optimizeNames(names, constants) {
        if (this.lhs instanceof code_1.Name && !names[this.lhs.str] && !this.sideEffects)
          return;
        this.rhs = optimizeExpr(this.rhs, names, constants);
        return this;
      }
      get names() {
        const names = this.lhs instanceof code_1.Name ? {} : { ...this.lhs.names };
        return addExprNames(names, this.rhs);
      }
    };
    var AssignOp = class extends Assign {
      constructor(lhs, op, rhs, sideEffects) {
        super(lhs, rhs, sideEffects);
        this.op = op;
      }
      render({ _n }) {
        return `${this.lhs} ${this.op}= ${this.rhs};` + _n;
      }
    };
    var Label = class extends Node {
      constructor(label) {
        super();
        this.label = label;
        this.names = {};
      }
      render({ _n }) {
        return `${this.label}:` + _n;
      }
    };
    var Break = class extends Node {
      constructor(label) {
        super();
        this.label = label;
        this.names = {};
      }
      render({ _n }) {
        const label = this.label ? ` ${this.label}` : "";
        return `break${label};` + _n;
      }
    };
    var Throw = class extends Node {
      constructor(error) {
        super();
        this.error = error;
      }
      render({ _n }) {
        return `throw ${this.error};` + _n;
      }
      get names() {
        return this.error.names;
      }
    };
    var AnyCode = class extends Node {
      constructor(code) {
        super();
        this.code = code;
      }
      render({ _n }) {
        return `${this.code};` + _n;
      }
      optimizeNodes() {
        return `${this.code}` ? this : void 0;
      }
      optimizeNames(names, constants) {
        this.code = optimizeExpr(this.code, names, constants);
        return this;
      }
      get names() {
        return this.code instanceof code_1._CodeOrName ? this.code.names : {};
      }
    };
    var ParentNode = class extends Node {
      constructor(nodes = []) {
        super();
        this.nodes = nodes;
      }
      render(opts) {
        return this.nodes.reduce((code, n) => code + n.render(opts), "");
      }
      optimizeNodes() {
        const { nodes } = this;
        let i = nodes.length;
        while (i--) {
          const n = nodes[i].optimizeNodes();
          if (Array.isArray(n))
            nodes.splice(i, 1, ...n);
          else if (n)
            nodes[i] = n;
          else
            nodes.splice(i, 1);
        }
        return nodes.length > 0 ? this : void 0;
      }
      optimizeNames(names, constants) {
        const { nodes } = this;
        let i = nodes.length;
        while (i--) {
          const n = nodes[i];
          if (n.optimizeNames(names, constants))
            continue;
          subtractNames(names, n.names);
          nodes.splice(i, 1);
        }
        return nodes.length > 0 ? this : void 0;
      }
      get names() {
        return this.nodes.reduce((names, n) => addNames(names, n.names), {});
      }
    };
    var BlockNode = class extends ParentNode {
      render(opts) {
        return "{" + opts._n + super.render(opts) + "}" + opts._n;
      }
    };
    var Root = class extends ParentNode {
    };
    var Else = class extends BlockNode {
    };
    Else.kind = "else";
    var If = class _If extends BlockNode {
      constructor(condition, nodes) {
        super(nodes);
        this.condition = condition;
      }
      render(opts) {
        let code = `if(${this.condition})` + super.render(opts);
        if (this.else)
          code += "else " + this.else.render(opts);
        return code;
      }
      optimizeNodes() {
        super.optimizeNodes();
        const cond = this.condition;
        if (cond === true)
          return this.nodes;
        let e = this.else;
        if (e) {
          const ns = e.optimizeNodes();
          e = this.else = Array.isArray(ns) ? new Else(ns) : ns;
        }
        if (e) {
          if (cond === false)
            return e instanceof _If ? e : e.nodes;
          if (this.nodes.length)
            return this;
          return new _If(not(cond), e instanceof _If ? [e] : e.nodes);
        }
        if (cond === false || !this.nodes.length)
          return void 0;
        return this;
      }
      optimizeNames(names, constants) {
        var _a;
        this.else = (_a = this.else) === null || _a === void 0 ? void 0 : _a.optimizeNames(names, constants);
        if (!(super.optimizeNames(names, constants) || this.else))
          return;
        this.condition = optimizeExpr(this.condition, names, constants);
        return this;
      }
      get names() {
        const names = super.names;
        addExprNames(names, this.condition);
        if (this.else)
          addNames(names, this.else.names);
        return names;
      }
    };
    If.kind = "if";
    var For = class extends BlockNode {
    };
    For.kind = "for";
    var ForLoop = class extends For {
      constructor(iteration) {
        super();
        this.iteration = iteration;
      }
      render(opts) {
        return `for(${this.iteration})` + super.render(opts);
      }
      optimizeNames(names, constants) {
        if (!super.optimizeNames(names, constants))
          return;
        this.iteration = optimizeExpr(this.iteration, names, constants);
        return this;
      }
      get names() {
        return addNames(super.names, this.iteration.names);
      }
    };
    var ForRange = class extends For {
      constructor(varKind, name, from, to) {
        super();
        this.varKind = varKind;
        this.name = name;
        this.from = from;
        this.to = to;
      }
      render(opts) {
        const varKind = opts.es5 ? scope_1.varKinds.var : this.varKind;
        const { name, from, to } = this;
        return `for(${varKind} ${name}=${from}; ${name}<${to}; ${name}++)` + super.render(opts);
      }
      get names() {
        const names = addExprNames(super.names, this.from);
        return addExprNames(names, this.to);
      }
    };
    var ForIter = class extends For {
      constructor(loop, varKind, name, iterable) {
        super();
        this.loop = loop;
        this.varKind = varKind;
        this.name = name;
        this.iterable = iterable;
      }
      render(opts) {
        return `for(${this.varKind} ${this.name} ${this.loop} ${this.iterable})` + super.render(opts);
      }
      optimizeNames(names, constants) {
        if (!super.optimizeNames(names, constants))
          return;
        this.iterable = optimizeExpr(this.iterable, names, constants);
        return this;
      }
      get names() {
        return addNames(super.names, this.iterable.names);
      }
    };
    var Func = class extends BlockNode {
      constructor(name, args, async) {
        super();
        this.name = name;
        this.args = args;
        this.async = async;
      }
      render(opts) {
        const _async = this.async ? "async " : "";
        return `${_async}function ${this.name}(${this.args})` + super.render(opts);
      }
    };
    Func.kind = "func";
    var Return = class extends ParentNode {
      render(opts) {
        return "return " + super.render(opts);
      }
    };
    Return.kind = "return";
    var Try = class extends BlockNode {
      render(opts) {
        let code = "try" + super.render(opts);
        if (this.catch)
          code += this.catch.render(opts);
        if (this.finally)
          code += this.finally.render(opts);
        return code;
      }
      optimizeNodes() {
        var _a, _b;
        super.optimizeNodes();
        (_a = this.catch) === null || _a === void 0 ? void 0 : _a.optimizeNodes();
        (_b = this.finally) === null || _b === void 0 ? void 0 : _b.optimizeNodes();
        return this;
      }
      optimizeNames(names, constants) {
        var _a, _b;
        super.optimizeNames(names, constants);
        (_a = this.catch) === null || _a === void 0 ? void 0 : _a.optimizeNames(names, constants);
        (_b = this.finally) === null || _b === void 0 ? void 0 : _b.optimizeNames(names, constants);
        return this;
      }
      get names() {
        const names = super.names;
        if (this.catch)
          addNames(names, this.catch.names);
        if (this.finally)
          addNames(names, this.finally.names);
        return names;
      }
    };
    var Catch = class extends BlockNode {
      constructor(error) {
        super();
        this.error = error;
      }
      render(opts) {
        return `catch(${this.error})` + super.render(opts);
      }
    };
    Catch.kind = "catch";
    var Finally = class extends BlockNode {
      render(opts) {
        return "finally" + super.render(opts);
      }
    };
    Finally.kind = "finally";
    var CodeGen = class {
      constructor(extScope, opts = {}) {
        this._values = {};
        this._blockStarts = [];
        this._constants = {};
        this.opts = { ...opts, _n: opts.lines ? "\n" : "" };
        this._extScope = extScope;
        this._scope = new scope_1.Scope({ parent: extScope });
        this._nodes = [new Root()];
      }
      toString() {
        return this._root.render(this.opts);
      }
      // returns unique name in the internal scope
      name(prefix) {
        return this._scope.name(prefix);
      }
      // reserves unique name in the external scope
      scopeName(prefix) {
        return this._extScope.name(prefix);
      }
      // reserves unique name in the external scope and assigns value to it
      scopeValue(prefixOrName, value) {
        const name = this._extScope.value(prefixOrName, value);
        const vs = this._values[name.prefix] || (this._values[name.prefix] = /* @__PURE__ */ new Set());
        vs.add(name);
        return name;
      }
      getScopeValue(prefix, keyOrRef) {
        return this._extScope.getValue(prefix, keyOrRef);
      }
      // return code that assigns values in the external scope to the names that are used internally
      // (same names that were returned by gen.scopeName or gen.scopeValue)
      scopeRefs(scopeName) {
        return this._extScope.scopeRefs(scopeName, this._values);
      }
      scopeCode() {
        return this._extScope.scopeCode(this._values);
      }
      _def(varKind, nameOrPrefix, rhs, constant) {
        const name = this._scope.toName(nameOrPrefix);
        if (rhs !== void 0 && constant)
          this._constants[name.str] = rhs;
        this._leafNode(new Def(varKind, name, rhs));
        return name;
      }
      // `const` declaration (`var` in es5 mode)
      const(nameOrPrefix, rhs, _constant) {
        return this._def(scope_1.varKinds.const, nameOrPrefix, rhs, _constant);
      }
      // `let` declaration with optional assignment (`var` in es5 mode)
      let(nameOrPrefix, rhs, _constant) {
        return this._def(scope_1.varKinds.let, nameOrPrefix, rhs, _constant);
      }
      // `var` declaration with optional assignment
      var(nameOrPrefix, rhs, _constant) {
        return this._def(scope_1.varKinds.var, nameOrPrefix, rhs, _constant);
      }
      // assignment code
      assign(lhs, rhs, sideEffects) {
        return this._leafNode(new Assign(lhs, rhs, sideEffects));
      }
      // `+=` code
      add(lhs, rhs) {
        return this._leafNode(new AssignOp(lhs, exports.operators.ADD, rhs));
      }
      // appends passed SafeExpr to code or executes Block
      code(c) {
        if (typeof c == "function")
          c();
        else if (c !== code_1.nil)
          this._leafNode(new AnyCode(c));
        return this;
      }
      // returns code for object literal for the passed argument list of key-value pairs
      object(...keyValues) {
        const code = ["{"];
        for (const [key, value] of keyValues) {
          if (code.length > 1)
            code.push(",");
          code.push(key);
          if (key !== value || this.opts.es5) {
            code.push(":");
            (0, code_1.addCodeArg)(code, value);
          }
        }
        code.push("}");
        return new code_1._Code(code);
      }
      // `if` clause (or statement if `thenBody` and, optionally, `elseBody` are passed)
      if(condition, thenBody, elseBody) {
        this._blockNode(new If(condition));
        if (thenBody && elseBody) {
          this.code(thenBody).else().code(elseBody).endIf();
        } else if (thenBody) {
          this.code(thenBody).endIf();
        } else if (elseBody) {
          throw new Error('CodeGen: "else" body without "then" body');
        }
        return this;
      }
      // `else if` clause - invalid without `if` or after `else` clauses
      elseIf(condition) {
        return this._elseNode(new If(condition));
      }
      // `else` clause - only valid after `if` or `else if` clauses
      else() {
        return this._elseNode(new Else());
      }
      // end `if` statement (needed if gen.if was used only with condition)
      endIf() {
        return this._endBlockNode(If, Else);
      }
      _for(node, forBody) {
        this._blockNode(node);
        if (forBody)
          this.code(forBody).endFor();
        return this;
      }
      // a generic `for` clause (or statement if `forBody` is passed)
      for(iteration, forBody) {
        return this._for(new ForLoop(iteration), forBody);
      }
      // `for` statement for a range of values
      forRange(nameOrPrefix, from, to, forBody, varKind = this.opts.es5 ? scope_1.varKinds.var : scope_1.varKinds.let) {
        const name = this._scope.toName(nameOrPrefix);
        return this._for(new ForRange(varKind, name, from, to), () => forBody(name));
      }
      // `for-of` statement (in es5 mode replace with a normal for loop)
      forOf(nameOrPrefix, iterable, forBody, varKind = scope_1.varKinds.const) {
        const name = this._scope.toName(nameOrPrefix);
        if (this.opts.es5) {
          const arr = iterable instanceof code_1.Name ? iterable : this.var("_arr", iterable);
          return this.forRange("_i", 0, (0, code_1._)`${arr}.length`, (i) => {
            this.var(name, (0, code_1._)`${arr}[${i}]`);
            forBody(name);
          });
        }
        return this._for(new ForIter("of", varKind, name, iterable), () => forBody(name));
      }
      // `for-in` statement.
      // With option `ownProperties` replaced with a `for-of` loop for object keys
      forIn(nameOrPrefix, obj, forBody, varKind = this.opts.es5 ? scope_1.varKinds.var : scope_1.varKinds.const) {
        if (this.opts.ownProperties) {
          return this.forOf(nameOrPrefix, (0, code_1._)`Object.keys(${obj})`, forBody);
        }
        const name = this._scope.toName(nameOrPrefix);
        return this._for(new ForIter("in", varKind, name, obj), () => forBody(name));
      }
      // end `for` loop
      endFor() {
        return this._endBlockNode(For);
      }
      // `label` statement
      label(label) {
        return this._leafNode(new Label(label));
      }
      // `break` statement
      break(label) {
        return this._leafNode(new Break(label));
      }
      // `return` statement
      return(value) {
        const node = new Return();
        this._blockNode(node);
        this.code(value);
        if (node.nodes.length !== 1)
          throw new Error('CodeGen: "return" should have one node');
        return this._endBlockNode(Return);
      }
      // `try` statement
      try(tryBody, catchCode, finallyCode) {
        if (!catchCode && !finallyCode)
          throw new Error('CodeGen: "try" without "catch" and "finally"');
        const node = new Try();
        this._blockNode(node);
        this.code(tryBody);
        if (catchCode) {
          const error = this.name("e");
          this._currNode = node.catch = new Catch(error);
          catchCode(error);
        }
        if (finallyCode) {
          this._currNode = node.finally = new Finally();
          this.code(finallyCode);
        }
        return this._endBlockNode(Catch, Finally);
      }
      // `throw` statement
      throw(error) {
        return this._leafNode(new Throw(error));
      }
      // start self-balancing block
      block(body, nodeCount) {
        this._blockStarts.push(this._nodes.length);
        if (body)
          this.code(body).endBlock(nodeCount);
        return this;
      }
      // end the current self-balancing block
      endBlock(nodeCount) {
        const len = this._blockStarts.pop();
        if (len === void 0)
          throw new Error("CodeGen: not in self-balancing block");
        const toClose = this._nodes.length - len;
        if (toClose < 0 || nodeCount !== void 0 && toClose !== nodeCount) {
          throw new Error(`CodeGen: wrong number of nodes: ${toClose} vs ${nodeCount} expected`);
        }
        this._nodes.length = len;
        return this;
      }
      // `function` heading (or definition if funcBody is passed)
      func(name, args = code_1.nil, async, funcBody) {
        this._blockNode(new Func(name, args, async));
        if (funcBody)
          this.code(funcBody).endFunc();
        return this;
      }
      // end function definition
      endFunc() {
        return this._endBlockNode(Func);
      }
      optimize(n = 1) {
        while (n-- > 0) {
          this._root.optimizeNodes();
          this._root.optimizeNames(this._root.names, this._constants);
        }
      }
      _leafNode(node) {
        this._currNode.nodes.push(node);
        return this;
      }
      _blockNode(node) {
        this._currNode.nodes.push(node);
        this._nodes.push(node);
      }
      _endBlockNode(N1, N2) {
        const n = this._currNode;
        if (n instanceof N1 || N2 && n instanceof N2) {
          this._nodes.pop();
          return this;
        }
        throw new Error(`CodeGen: not in block "${N2 ? `${N1.kind}/${N2.kind}` : N1.kind}"`);
      }
      _elseNode(node) {
        const n = this._currNode;
        if (!(n instanceof If)) {
          throw new Error('CodeGen: "else" without "if"');
        }
        this._currNode = n.else = node;
        return this;
      }
      get _root() {
        return this._nodes[0];
      }
      get _currNode() {
        const ns = this._nodes;
        return ns[ns.length - 1];
      }
      set _currNode(node) {
        const ns = this._nodes;
        ns[ns.length - 1] = node;
      }
    };
    exports.CodeGen = CodeGen;
    function addNames(names, from) {
      for (const n in from)
        names[n] = (names[n] || 0) + (from[n] || 0);
      return names;
    }
    function addExprNames(names, from) {
      return from instanceof code_1._CodeOrName ? addNames(names, from.names) : names;
    }
    function optimizeExpr(expr, names, constants) {
      if (expr instanceof code_1.Name)
        return replaceName(expr);
      if (!canOptimize(expr))
        return expr;
      return new code_1._Code(expr._items.reduce((items, c) => {
        if (c instanceof code_1.Name)
          c = replaceName(c);
        if (c instanceof code_1._Code)
          items.push(...c._items);
        else
          items.push(c);
        return items;
      }, []));
      function replaceName(n) {
        const c = constants[n.str];
        if (c === void 0 || names[n.str] !== 1)
          return n;
        delete names[n.str];
        return c;
      }
      function canOptimize(e) {
        return e instanceof code_1._Code && e._items.some((c) => c instanceof code_1.Name && names[c.str] === 1 && constants[c.str] !== void 0);
      }
    }
    function subtractNames(names, from) {
      for (const n in from)
        names[n] = (names[n] || 0) - (from[n] || 0);
    }
    function not(x) {
      return typeof x == "boolean" || typeof x == "number" || x === null ? !x : (0, code_1._)`!${par(x)}`;
    }
    exports.not = not;
    var andCode = mappend(exports.operators.AND);
    function and(...args) {
      return args.reduce(andCode);
    }
    exports.and = and;
    var orCode = mappend(exports.operators.OR);
    function or(...args) {
      return args.reduce(orCode);
    }
    exports.or = or;
    function mappend(op) {
      return (x, y) => x === code_1.nil ? y : y === code_1.nil ? x : (0, code_1._)`${par(x)} ${op} ${par(y)}`;
    }
    function par(x) {
      return x instanceof code_1.Name ? x : (0, code_1._)`(${x})`;
    }
  }
});

// node_modules/ajv/dist/compile/util.js
var require_util = __commonJS({
  "node_modules/ajv/dist/compile/util.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.checkStrictMode = exports.getErrorPath = exports.Type = exports.useFunc = exports.setEvaluated = exports.evaluatedPropsToName = exports.mergeEvaluated = exports.eachItem = exports.unescapeJsonPointer = exports.escapeJsonPointer = exports.escapeFragment = exports.unescapeFragment = exports.schemaRefOrVal = exports.schemaHasRulesButRef = exports.schemaHasRules = exports.checkUnknownRules = exports.alwaysValidSchema = exports.toHash = void 0;
    var codegen_1 = require_codegen();
    var code_1 = require_code();
    function toHash(arr) {
      const hash = {};
      for (const item of arr)
        hash[item] = true;
      return hash;
    }
    exports.toHash = toHash;
    function alwaysValidSchema(it, schema) {
      if (typeof schema == "boolean")
        return schema;
      if (Object.keys(schema).length === 0)
        return true;
      checkUnknownRules(it, schema);
      return !schemaHasRules(schema, it.self.RULES.all);
    }
    exports.alwaysValidSchema = alwaysValidSchema;
    function checkUnknownRules(it, schema = it.schema) {
      const { opts, self } = it;
      if (!opts.strictSchema)
        return;
      if (typeof schema === "boolean")
        return;
      const rules = self.RULES.keywords;
      for (const key in schema) {
        if (!rules[key])
          checkStrictMode(it, `unknown keyword: "${key}"`);
      }
    }
    exports.checkUnknownRules = checkUnknownRules;
    function schemaHasRules(schema, rules) {
      if (typeof schema == "boolean")
        return !schema;
      for (const key in schema)
        if (rules[key])
          return true;
      return false;
    }
    exports.schemaHasRules = schemaHasRules;
    function schemaHasRulesButRef(schema, RULES) {
      if (typeof schema == "boolean")
        return !schema;
      for (const key in schema)
        if (key !== "$ref" && RULES.all[key])
          return true;
      return false;
    }
    exports.schemaHasRulesButRef = schemaHasRulesButRef;
    function schemaRefOrVal({ topSchemaRef, schemaPath }, schema, keyword, $data) {
      if (!$data) {
        if (typeof schema == "number" || typeof schema == "boolean")
          return schema;
        if (typeof schema == "string")
          return (0, codegen_1._)`${schema}`;
      }
      return (0, codegen_1._)`${topSchemaRef}${schemaPath}${(0, codegen_1.getProperty)(keyword)}`;
    }
    exports.schemaRefOrVal = schemaRefOrVal;
    function unescapeFragment(str) {
      return unescapeJsonPointer(decodeURIComponent(str));
    }
    exports.unescapeFragment = unescapeFragment;
    function escapeFragment(str) {
      return encodeURIComponent(escapeJsonPointer(str));
    }
    exports.escapeFragment = escapeFragment;
    function escapeJsonPointer(str) {
      if (typeof str == "number")
        return `${str}`;
      return str.replace(/~/g, "~0").replace(/\//g, "~1");
    }
    exports.escapeJsonPointer = escapeJsonPointer;
    function unescapeJsonPointer(str) {
      return str.replace(/~1/g, "/").replace(/~0/g, "~");
    }
    exports.unescapeJsonPointer = unescapeJsonPointer;
    function eachItem(xs, f) {
      if (Array.isArray(xs)) {
        for (const x of xs)
          f(x);
      } else {
        f(xs);
      }
    }
    exports.eachItem = eachItem;
    function makeMergeEvaluated({ mergeNames, mergeToName, mergeValues, resultToName }) {
      return (gen, from, to, toName) => {
        const res = to === void 0 ? from : to instanceof codegen_1.Name ? (from instanceof codegen_1.Name ? mergeNames(gen, from, to) : mergeToName(gen, from, to), to) : from instanceof codegen_1.Name ? (mergeToName(gen, to, from), from) : mergeValues(from, to);
        return toName === codegen_1.Name && !(res instanceof codegen_1.Name) ? resultToName(gen, res) : res;
      };
    }
    exports.mergeEvaluated = {
      props: makeMergeEvaluated({
        mergeNames: (gen, from, to) => gen.if((0, codegen_1._)`${to} !== true && ${from} !== undefined`, () => {
          gen.if((0, codegen_1._)`${from} === true`, () => gen.assign(to, true), () => gen.assign(to, (0, codegen_1._)`${to} || {}`).code((0, codegen_1._)`Object.assign(${to}, ${from})`));
        }),
        mergeToName: (gen, from, to) => gen.if((0, codegen_1._)`${to} !== true`, () => {
          if (from === true) {
            gen.assign(to, true);
          } else {
            gen.assign(to, (0, codegen_1._)`${to} || {}`);
            setEvaluated(gen, to, from);
          }
        }),
        mergeValues: (from, to) => from === true ? true : { ...from, ...to },
        resultToName: evaluatedPropsToName
      }),
      items: makeMergeEvaluated({
        mergeNames: (gen, from, to) => gen.if((0, codegen_1._)`${to} !== true && ${from} !== undefined`, () => gen.assign(to, (0, codegen_1._)`${from} === true ? true : ${to} > ${from} ? ${to} : ${from}`)),
        mergeToName: (gen, from, to) => gen.if((0, codegen_1._)`${to} !== true`, () => gen.assign(to, from === true ? true : (0, codegen_1._)`${to} > ${from} ? ${to} : ${from}`)),
        mergeValues: (from, to) => from === true ? true : Math.max(from, to),
        resultToName: (gen, items) => gen.var("items", items)
      })
    };
    function evaluatedPropsToName(gen, ps) {
      if (ps === true)
        return gen.var("props", true);
      const props = gen.var("props", (0, codegen_1._)`{}`);
      if (ps !== void 0)
        setEvaluated(gen, props, ps);
      return props;
    }
    exports.evaluatedPropsToName = evaluatedPropsToName;
    function setEvaluated(gen, props, ps) {
      Object.keys(ps).forEach((p) => gen.assign((0, codegen_1._)`${props}${(0, codegen_1.getProperty)(p)}`, true));
    }
    exports.setEvaluated = setEvaluated;
    var snippets = {};
    function useFunc(gen, f) {
      return gen.scopeValue("func", {
        ref: f,
        code: snippets[f.code] || (snippets[f.code] = new code_1._Code(f.code))
      });
    }
    exports.useFunc = useFunc;
    var Type;
    (function(Type2) {
      Type2[Type2["Num"] = 0] = "Num";
      Type2[Type2["Str"] = 1] = "Str";
    })(Type || (exports.Type = Type = {}));
    function getErrorPath(dataProp, dataPropType, jsPropertySyntax) {
      if (dataProp instanceof codegen_1.Name) {
        const isNumber = dataPropType === Type.Num;
        return jsPropertySyntax ? isNumber ? (0, codegen_1._)`"[" + ${dataProp} + "]"` : (0, codegen_1._)`"['" + ${dataProp} + "']"` : isNumber ? (0, codegen_1._)`"/" + ${dataProp}` : (0, codegen_1._)`"/" + ${dataProp}.replace(/~/g, "~0").replace(/\\//g, "~1")`;
      }
      return jsPropertySyntax ? (0, codegen_1.getProperty)(dataProp).toString() : "/" + escapeJsonPointer(dataProp);
    }
    exports.getErrorPath = getErrorPath;
    function checkStrictMode(it, msg, mode = it.opts.strictSchema) {
      if (!mode)
        return;
      msg = `strict mode: ${msg}`;
      if (mode === true)
        throw new Error(msg);
      it.self.logger.warn(msg);
    }
    exports.checkStrictMode = checkStrictMode;
  }
});

// node_modules/ajv/dist/compile/names.js
var require_names = __commonJS({
  "node_modules/ajv/dist/compile/names.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var names = {
      // validation function arguments
      data: new codegen_1.Name("data"),
      // data passed to validation function
      // args passed from referencing schema
      valCxt: new codegen_1.Name("valCxt"),
      // validation/data context - should not be used directly, it is destructured to the names below
      instancePath: new codegen_1.Name("instancePath"),
      parentData: new codegen_1.Name("parentData"),
      parentDataProperty: new codegen_1.Name("parentDataProperty"),
      rootData: new codegen_1.Name("rootData"),
      // root data - same as the data passed to the first/top validation function
      dynamicAnchors: new codegen_1.Name("dynamicAnchors"),
      // used to support recursiveRef and dynamicRef
      // function scoped variables
      vErrors: new codegen_1.Name("vErrors"),
      // null or array of validation errors
      errors: new codegen_1.Name("errors"),
      // counter of validation errors
      this: new codegen_1.Name("this"),
      // "globals"
      self: new codegen_1.Name("self"),
      scope: new codegen_1.Name("scope"),
      // JTD serialize/parse name for JSON string and position
      json: new codegen_1.Name("json"),
      jsonPos: new codegen_1.Name("jsonPos"),
      jsonLen: new codegen_1.Name("jsonLen"),
      jsonPart: new codegen_1.Name("jsonPart")
    };
    exports.default = names;
  }
});

// node_modules/ajv/dist/compile/errors.js
var require_errors = __commonJS({
  "node_modules/ajv/dist/compile/errors.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.extendErrors = exports.resetErrorsCount = exports.reportExtraError = exports.reportError = exports.keyword$DataError = exports.keywordError = void 0;
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var names_1 = require_names();
    exports.keywordError = {
      message: ({ keyword }) => (0, codegen_1.str)`must pass "${keyword}" keyword validation`
    };
    exports.keyword$DataError = {
      message: ({ keyword, schemaType }) => schemaType ? (0, codegen_1.str)`"${keyword}" keyword must be ${schemaType} ($data)` : (0, codegen_1.str)`"${keyword}" keyword is invalid ($data)`
    };
    function reportError(cxt, error = exports.keywordError, errorPaths, overrideAllErrors) {
      const { it } = cxt;
      const { gen, compositeRule, allErrors } = it;
      const errObj = errorObjectCode(cxt, error, errorPaths);
      if (overrideAllErrors !== null && overrideAllErrors !== void 0 ? overrideAllErrors : compositeRule || allErrors) {
        addError(gen, errObj);
      } else {
        returnErrors(it, (0, codegen_1._)`[${errObj}]`);
      }
    }
    exports.reportError = reportError;
    function reportExtraError(cxt, error = exports.keywordError, errorPaths) {
      const { it } = cxt;
      const { gen, compositeRule, allErrors } = it;
      const errObj = errorObjectCode(cxt, error, errorPaths);
      addError(gen, errObj);
      if (!(compositeRule || allErrors)) {
        returnErrors(it, names_1.default.vErrors);
      }
    }
    exports.reportExtraError = reportExtraError;
    function resetErrorsCount(gen, errsCount) {
      gen.assign(names_1.default.errors, errsCount);
      gen.if((0, codegen_1._)`${names_1.default.vErrors} !== null`, () => gen.if(errsCount, () => gen.assign((0, codegen_1._)`${names_1.default.vErrors}.length`, errsCount), () => gen.assign(names_1.default.vErrors, null)));
    }
    exports.resetErrorsCount = resetErrorsCount;
    function extendErrors({ gen, keyword, schemaValue, data, errsCount, it }) {
      if (errsCount === void 0)
        throw new Error("ajv implementation error");
      const err = gen.name("err");
      gen.forRange("i", errsCount, names_1.default.errors, (i) => {
        gen.const(err, (0, codegen_1._)`${names_1.default.vErrors}[${i}]`);
        gen.if((0, codegen_1._)`${err}.instancePath === undefined`, () => gen.assign((0, codegen_1._)`${err}.instancePath`, (0, codegen_1.strConcat)(names_1.default.instancePath, it.errorPath)));
        gen.assign((0, codegen_1._)`${err}.schemaPath`, (0, codegen_1.str)`${it.errSchemaPath}/${keyword}`);
        if (it.opts.verbose) {
          gen.assign((0, codegen_1._)`${err}.schema`, schemaValue);
          gen.assign((0, codegen_1._)`${err}.data`, data);
        }
      });
    }
    exports.extendErrors = extendErrors;
    function addError(gen, errObj) {
      const err = gen.const("err", errObj);
      gen.if((0, codegen_1._)`${names_1.default.vErrors} === null`, () => gen.assign(names_1.default.vErrors, (0, codegen_1._)`[${err}]`), (0, codegen_1._)`${names_1.default.vErrors}.push(${err})`);
      gen.code((0, codegen_1._)`${names_1.default.errors}++`);
    }
    function returnErrors(it, errs) {
      const { gen, validateName, schemaEnv } = it;
      if (schemaEnv.$async) {
        gen.throw((0, codegen_1._)`new ${it.ValidationError}(${errs})`);
      } else {
        gen.assign((0, codegen_1._)`${validateName}.errors`, errs);
        gen.return(false);
      }
    }
    var E = {
      keyword: new codegen_1.Name("keyword"),
      schemaPath: new codegen_1.Name("schemaPath"),
      // also used in JTD errors
      params: new codegen_1.Name("params"),
      propertyName: new codegen_1.Name("propertyName"),
      message: new codegen_1.Name("message"),
      schema: new codegen_1.Name("schema"),
      parentSchema: new codegen_1.Name("parentSchema")
    };
    function errorObjectCode(cxt, error, errorPaths) {
      const { createErrors } = cxt.it;
      if (createErrors === false)
        return (0, codegen_1._)`{}`;
      return errorObject(cxt, error, errorPaths);
    }
    function errorObject(cxt, error, errorPaths = {}) {
      const { gen, it } = cxt;
      const keyValues = [
        errorInstancePath(it, errorPaths),
        errorSchemaPath(cxt, errorPaths)
      ];
      extraErrorProps(cxt, error, keyValues);
      return gen.object(...keyValues);
    }
    function errorInstancePath({ errorPath }, { instancePath }) {
      const instPath = instancePath ? (0, codegen_1.str)`${errorPath}${(0, util_1.getErrorPath)(instancePath, util_1.Type.Str)}` : errorPath;
      return [names_1.default.instancePath, (0, codegen_1.strConcat)(names_1.default.instancePath, instPath)];
    }
    function errorSchemaPath({ keyword, it: { errSchemaPath } }, { schemaPath, parentSchema }) {
      let schPath = parentSchema ? errSchemaPath : (0, codegen_1.str)`${errSchemaPath}/${keyword}`;
      if (schemaPath) {
        schPath = (0, codegen_1.str)`${schPath}${(0, util_1.getErrorPath)(schemaPath, util_1.Type.Str)}`;
      }
      return [E.schemaPath, schPath];
    }
    function extraErrorProps(cxt, { params, message }, keyValues) {
      const { keyword, data, schemaValue, it } = cxt;
      const { opts, propertyName, topSchemaRef, schemaPath } = it;
      keyValues.push([E.keyword, keyword], [E.params, typeof params == "function" ? params(cxt) : params || (0, codegen_1._)`{}`]);
      if (opts.messages) {
        keyValues.push([E.message, typeof message == "function" ? message(cxt) : message]);
      }
      if (opts.verbose) {
        keyValues.push([E.schema, schemaValue], [E.parentSchema, (0, codegen_1._)`${topSchemaRef}${schemaPath}`], [names_1.default.data, data]);
      }
      if (propertyName)
        keyValues.push([E.propertyName, propertyName]);
    }
  }
});

// node_modules/ajv/dist/compile/validate/boolSchema.js
var require_boolSchema = __commonJS({
  "node_modules/ajv/dist/compile/validate/boolSchema.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.boolOrEmptySchema = exports.topBoolOrEmptySchema = void 0;
    var errors_1 = require_errors();
    var codegen_1 = require_codegen();
    var names_1 = require_names();
    var boolError = {
      message: "boolean schema is false"
    };
    function topBoolOrEmptySchema(it) {
      const { gen, schema, validateName } = it;
      if (schema === false) {
        falseSchemaError(it, false);
      } else if (typeof schema == "object" && schema.$async === true) {
        gen.return(names_1.default.data);
      } else {
        gen.assign((0, codegen_1._)`${validateName}.errors`, null);
        gen.return(true);
      }
    }
    exports.topBoolOrEmptySchema = topBoolOrEmptySchema;
    function boolOrEmptySchema(it, valid) {
      const { gen, schema } = it;
      if (schema === false) {
        gen.var(valid, false);
        falseSchemaError(it);
      } else {
        gen.var(valid, true);
      }
    }
    exports.boolOrEmptySchema = boolOrEmptySchema;
    function falseSchemaError(it, overrideAllErrors) {
      const { gen, data } = it;
      const cxt = {
        gen,
        keyword: "false schema",
        data,
        schema: false,
        schemaCode: false,
        schemaValue: false,
        params: {},
        it
      };
      (0, errors_1.reportError)(cxt, boolError, void 0, overrideAllErrors);
    }
  }
});

// node_modules/ajv/dist/compile/rules.js
var require_rules = __commonJS({
  "node_modules/ajv/dist/compile/rules.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.getRules = exports.isJSONType = void 0;
    var _jsonTypes = ["string", "number", "integer", "boolean", "null", "object", "array"];
    var jsonTypes = new Set(_jsonTypes);
    function isJSONType(x) {
      return typeof x == "string" && jsonTypes.has(x);
    }
    exports.isJSONType = isJSONType;
    function getRules() {
      const groups = {
        number: { type: "number", rules: [] },
        string: { type: "string", rules: [] },
        array: { type: "array", rules: [] },
        object: { type: "object", rules: [] }
      };
      return {
        types: { ...groups, integer: true, boolean: true, null: true },
        rules: [{ rules: [] }, groups.number, groups.string, groups.array, groups.object],
        post: { rules: [] },
        all: {},
        keywords: {}
      };
    }
    exports.getRules = getRules;
  }
});

// node_modules/ajv/dist/compile/validate/applicability.js
var require_applicability = __commonJS({
  "node_modules/ajv/dist/compile/validate/applicability.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.shouldUseRule = exports.shouldUseGroup = exports.schemaHasRulesForType = void 0;
    function schemaHasRulesForType({ schema, self }, type) {
      const group = self.RULES.types[type];
      return group && group !== true && shouldUseGroup(schema, group);
    }
    exports.schemaHasRulesForType = schemaHasRulesForType;
    function shouldUseGroup(schema, group) {
      return group.rules.some((rule) => shouldUseRule(schema, rule));
    }
    exports.shouldUseGroup = shouldUseGroup;
    function shouldUseRule(schema, rule) {
      var _a;
      return schema[rule.keyword] !== void 0 || ((_a = rule.definition.implements) === null || _a === void 0 ? void 0 : _a.some((kwd) => schema[kwd] !== void 0));
    }
    exports.shouldUseRule = shouldUseRule;
  }
});

// node_modules/ajv/dist/compile/validate/dataType.js
var require_dataType = __commonJS({
  "node_modules/ajv/dist/compile/validate/dataType.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.reportTypeError = exports.checkDataTypes = exports.checkDataType = exports.coerceAndCheckDataType = exports.getJSONTypes = exports.getSchemaTypes = exports.DataType = void 0;
    var rules_1 = require_rules();
    var applicability_1 = require_applicability();
    var errors_1 = require_errors();
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var DataType;
    (function(DataType2) {
      DataType2[DataType2["Correct"] = 0] = "Correct";
      DataType2[DataType2["Wrong"] = 1] = "Wrong";
    })(DataType || (exports.DataType = DataType = {}));
    function getSchemaTypes(schema) {
      const types = getJSONTypes(schema.type);
      const hasNull = types.includes("null");
      if (hasNull) {
        if (schema.nullable === false)
          throw new Error("type: null contradicts nullable: false");
      } else {
        if (!types.length && schema.nullable !== void 0) {
          throw new Error('"nullable" cannot be used without "type"');
        }
        if (schema.nullable === true)
          types.push("null");
      }
      return types;
    }
    exports.getSchemaTypes = getSchemaTypes;
    function getJSONTypes(ts) {
      const types = Array.isArray(ts) ? ts : ts ? [ts] : [];
      if (types.every(rules_1.isJSONType))
        return types;
      throw new Error("type must be JSONType or JSONType[]: " + types.join(","));
    }
    exports.getJSONTypes = getJSONTypes;
    function coerceAndCheckDataType(it, types) {
      const { gen, data, opts } = it;
      const coerceTo = coerceToTypes(types, opts.coerceTypes);
      const checkTypes = types.length > 0 && !(coerceTo.length === 0 && types.length === 1 && (0, applicability_1.schemaHasRulesForType)(it, types[0]));
      if (checkTypes) {
        const wrongType = checkDataTypes(types, data, opts.strictNumbers, DataType.Wrong);
        gen.if(wrongType, () => {
          if (coerceTo.length)
            coerceData(it, types, coerceTo);
          else
            reportTypeError(it);
        });
      }
      return checkTypes;
    }
    exports.coerceAndCheckDataType = coerceAndCheckDataType;
    var COERCIBLE = /* @__PURE__ */ new Set(["string", "number", "integer", "boolean", "null"]);
    function coerceToTypes(types, coerceTypes) {
      return coerceTypes ? types.filter((t) => COERCIBLE.has(t) || coerceTypes === "array" && t === "array") : [];
    }
    function coerceData(it, types, coerceTo) {
      const { gen, data, opts } = it;
      const dataType = gen.let("dataType", (0, codegen_1._)`typeof ${data}`);
      const coerced = gen.let("coerced", (0, codegen_1._)`undefined`);
      if (opts.coerceTypes === "array") {
        gen.if((0, codegen_1._)`${dataType} == 'object' && Array.isArray(${data}) && ${data}.length == 1`, () => gen.assign(data, (0, codegen_1._)`${data}[0]`).assign(dataType, (0, codegen_1._)`typeof ${data}`).if(checkDataTypes(types, data, opts.strictNumbers), () => gen.assign(coerced, data)));
      }
      gen.if((0, codegen_1._)`${coerced} !== undefined`);
      for (const t of coerceTo) {
        if (COERCIBLE.has(t) || t === "array" && opts.coerceTypes === "array") {
          coerceSpecificType(t);
        }
      }
      gen.else();
      reportTypeError(it);
      gen.endIf();
      gen.if((0, codegen_1._)`${coerced} !== undefined`, () => {
        gen.assign(data, coerced);
        assignParentData(it, coerced);
      });
      function coerceSpecificType(t) {
        switch (t) {
          case "string":
            gen.elseIf((0, codegen_1._)`${dataType} == "number" || ${dataType} == "boolean"`).assign(coerced, (0, codegen_1._)`"" + ${data}`).elseIf((0, codegen_1._)`${data} === null`).assign(coerced, (0, codegen_1._)`""`);
            return;
          case "number":
            gen.elseIf((0, codegen_1._)`${dataType} == "boolean" || ${data} === null
              || (${dataType} == "string" && ${data} && ${data} == +${data})`).assign(coerced, (0, codegen_1._)`+${data}`);
            return;
          case "integer":
            gen.elseIf((0, codegen_1._)`${dataType} === "boolean" || ${data} === null
              || (${dataType} === "string" && ${data} && ${data} == +${data} && !(${data} % 1))`).assign(coerced, (0, codegen_1._)`+${data}`);
            return;
          case "boolean":
            gen.elseIf((0, codegen_1._)`${data} === "false" || ${data} === 0 || ${data} === null`).assign(coerced, false).elseIf((0, codegen_1._)`${data} === "true" || ${data} === 1`).assign(coerced, true);
            return;
          case "null":
            gen.elseIf((0, codegen_1._)`${data} === "" || ${data} === 0 || ${data} === false`);
            gen.assign(coerced, null);
            return;
          case "array":
            gen.elseIf((0, codegen_1._)`${dataType} === "string" || ${dataType} === "number"
              || ${dataType} === "boolean" || ${data} === null`).assign(coerced, (0, codegen_1._)`[${data}]`);
        }
      }
    }
    function assignParentData({ gen, parentData, parentDataProperty }, expr) {
      gen.if((0, codegen_1._)`${parentData} !== undefined`, () => gen.assign((0, codegen_1._)`${parentData}[${parentDataProperty}]`, expr));
    }
    function checkDataType(dataType, data, strictNums, correct = DataType.Correct) {
      const EQ = correct === DataType.Correct ? codegen_1.operators.EQ : codegen_1.operators.NEQ;
      let cond;
      switch (dataType) {
        case "null":
          return (0, codegen_1._)`${data} ${EQ} null`;
        case "array":
          cond = (0, codegen_1._)`Array.isArray(${data})`;
          break;
        case "object":
          cond = (0, codegen_1._)`${data} && typeof ${data} == "object" && !Array.isArray(${data})`;
          break;
        case "integer":
          cond = numCond((0, codegen_1._)`!(${data} % 1) && !isNaN(${data})`);
          break;
        case "number":
          cond = numCond();
          break;
        default:
          return (0, codegen_1._)`typeof ${data} ${EQ} ${dataType}`;
      }
      return correct === DataType.Correct ? cond : (0, codegen_1.not)(cond);
      function numCond(_cond = codegen_1.nil) {
        return (0, codegen_1.and)((0, codegen_1._)`typeof ${data} == "number"`, _cond, strictNums ? (0, codegen_1._)`isFinite(${data})` : codegen_1.nil);
      }
    }
    exports.checkDataType = checkDataType;
    function checkDataTypes(dataTypes, data, strictNums, correct) {
      if (dataTypes.length === 1) {
        return checkDataType(dataTypes[0], data, strictNums, correct);
      }
      let cond;
      const types = (0, util_1.toHash)(dataTypes);
      if (types.array && types.object) {
        const notObj = (0, codegen_1._)`typeof ${data} != "object"`;
        cond = types.null ? notObj : (0, codegen_1._)`!${data} || ${notObj}`;
        delete types.null;
        delete types.array;
        delete types.object;
      } else {
        cond = codegen_1.nil;
      }
      if (types.number)
        delete types.integer;
      for (const t in types)
        cond = (0, codegen_1.and)(cond, checkDataType(t, data, strictNums, correct));
      return cond;
    }
    exports.checkDataTypes = checkDataTypes;
    var typeError = {
      message: ({ schema }) => `must be ${schema}`,
      params: ({ schema, schemaValue }) => typeof schema == "string" ? (0, codegen_1._)`{type: ${schema}}` : (0, codegen_1._)`{type: ${schemaValue}}`
    };
    function reportTypeError(it) {
      const cxt = getTypeErrorContext(it);
      (0, errors_1.reportError)(cxt, typeError);
    }
    exports.reportTypeError = reportTypeError;
    function getTypeErrorContext(it) {
      const { gen, data, schema } = it;
      const schemaCode = (0, util_1.schemaRefOrVal)(it, schema, "type");
      return {
        gen,
        keyword: "type",
        data,
        schema: schema.type,
        schemaCode,
        schemaValue: schemaCode,
        parentSchema: schema,
        params: {},
        it
      };
    }
  }
});

// node_modules/ajv/dist/compile/validate/defaults.js
var require_defaults = __commonJS({
  "node_modules/ajv/dist/compile/validate/defaults.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.assignDefaults = void 0;
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    function assignDefaults(it, ty) {
      const { properties, items } = it.schema;
      if (ty === "object" && properties) {
        for (const key in properties) {
          assignDefault(it, key, properties[key].default);
        }
      } else if (ty === "array" && Array.isArray(items)) {
        items.forEach((sch, i) => assignDefault(it, i, sch.default));
      }
    }
    exports.assignDefaults = assignDefaults;
    function assignDefault(it, prop, defaultValue) {
      const { gen, compositeRule, data, opts } = it;
      if (defaultValue === void 0)
        return;
      const childData = (0, codegen_1._)`${data}${(0, codegen_1.getProperty)(prop)}`;
      if (compositeRule) {
        (0, util_1.checkStrictMode)(it, `default is ignored for: ${childData}`);
        return;
      }
      let condition = (0, codegen_1._)`${childData} === undefined`;
      if (opts.useDefaults === "empty") {
        condition = (0, codegen_1._)`${condition} || ${childData} === null || ${childData} === ""`;
      }
      gen.if(condition, (0, codegen_1._)`${childData} = ${(0, codegen_1.stringify)(defaultValue)}`);
    }
  }
});

// node_modules/ajv/dist/vocabularies/code.js
var require_code2 = __commonJS({
  "node_modules/ajv/dist/vocabularies/code.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.validateUnion = exports.validateArray = exports.usePattern = exports.callValidateCode = exports.schemaProperties = exports.allSchemaProperties = exports.noPropertyInData = exports.propertyInData = exports.isOwnProperty = exports.hasPropFunc = exports.reportMissingProp = exports.checkMissingProp = exports.checkReportMissingProp = void 0;
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var names_1 = require_names();
    var util_2 = require_util();
    function checkReportMissingProp(cxt, prop) {
      const { gen, data, it } = cxt;
      gen.if(noPropertyInData(gen, data, prop, it.opts.ownProperties), () => {
        cxt.setParams({ missingProperty: (0, codegen_1._)`${prop}` }, true);
        cxt.error();
      });
    }
    exports.checkReportMissingProp = checkReportMissingProp;
    function checkMissingProp({ gen, data, it: { opts } }, properties, missing) {
      return (0, codegen_1.or)(...properties.map((prop) => (0, codegen_1.and)(noPropertyInData(gen, data, prop, opts.ownProperties), (0, codegen_1._)`${missing} = ${prop}`)));
    }
    exports.checkMissingProp = checkMissingProp;
    function reportMissingProp(cxt, missing) {
      cxt.setParams({ missingProperty: missing }, true);
      cxt.error();
    }
    exports.reportMissingProp = reportMissingProp;
    function hasPropFunc(gen) {
      return gen.scopeValue("func", {
        // eslint-disable-next-line @typescript-eslint/unbound-method
        ref: Object.prototype.hasOwnProperty,
        code: (0, codegen_1._)`Object.prototype.hasOwnProperty`
      });
    }
    exports.hasPropFunc = hasPropFunc;
    function isOwnProperty(gen, data, property) {
      return (0, codegen_1._)`${hasPropFunc(gen)}.call(${data}, ${property})`;
    }
    exports.isOwnProperty = isOwnProperty;
    function propertyInData(gen, data, property, ownProperties) {
      const cond = (0, codegen_1._)`${data}${(0, codegen_1.getProperty)(property)} !== undefined`;
      return ownProperties ? (0, codegen_1._)`${cond} && ${isOwnProperty(gen, data, property)}` : cond;
    }
    exports.propertyInData = propertyInData;
    function noPropertyInData(gen, data, property, ownProperties) {
      const cond = (0, codegen_1._)`${data}${(0, codegen_1.getProperty)(property)} === undefined`;
      return ownProperties ? (0, codegen_1.or)(cond, (0, codegen_1.not)(isOwnProperty(gen, data, property))) : cond;
    }
    exports.noPropertyInData = noPropertyInData;
    function allSchemaProperties(schemaMap) {
      return schemaMap ? Object.keys(schemaMap).filter((p) => p !== "__proto__") : [];
    }
    exports.allSchemaProperties = allSchemaProperties;
    function schemaProperties(it, schemaMap) {
      return allSchemaProperties(schemaMap).filter((p) => !(0, util_1.alwaysValidSchema)(it, schemaMap[p]));
    }
    exports.schemaProperties = schemaProperties;
    function callValidateCode({ schemaCode, data, it: { gen, topSchemaRef, schemaPath, errorPath }, it }, func, context, passSchema) {
      const dataAndSchema = passSchema ? (0, codegen_1._)`${schemaCode}, ${data}, ${topSchemaRef}${schemaPath}` : data;
      const valCxt = [
        [names_1.default.instancePath, (0, codegen_1.strConcat)(names_1.default.instancePath, errorPath)],
        [names_1.default.parentData, it.parentData],
        [names_1.default.parentDataProperty, it.parentDataProperty],
        [names_1.default.rootData, names_1.default.rootData]
      ];
      if (it.opts.dynamicRef)
        valCxt.push([names_1.default.dynamicAnchors, names_1.default.dynamicAnchors]);
      const args = (0, codegen_1._)`${dataAndSchema}, ${gen.object(...valCxt)}`;
      return context !== codegen_1.nil ? (0, codegen_1._)`${func}.call(${context}, ${args})` : (0, codegen_1._)`${func}(${args})`;
    }
    exports.callValidateCode = callValidateCode;
    var newRegExp = (0, codegen_1._)`new RegExp`;
    function usePattern({ gen, it: { opts } }, pattern) {
      const u = opts.unicodeRegExp ? "u" : "";
      const { regExp } = opts.code;
      const rx = regExp(pattern, u);
      return gen.scopeValue("pattern", {
        key: rx.toString(),
        ref: rx,
        code: (0, codegen_1._)`${regExp.code === "new RegExp" ? newRegExp : (0, util_2.useFunc)(gen, regExp)}(${pattern}, ${u})`
      });
    }
    exports.usePattern = usePattern;
    function validateArray(cxt) {
      const { gen, data, keyword, it } = cxt;
      const valid = gen.name("valid");
      if (it.allErrors) {
        const validArr = gen.let("valid", true);
        validateItems(() => gen.assign(validArr, false));
        return validArr;
      }
      gen.var(valid, true);
      validateItems(() => gen.break());
      return valid;
      function validateItems(notValid) {
        const len = gen.const("len", (0, codegen_1._)`${data}.length`);
        gen.forRange("i", 0, len, (i) => {
          cxt.subschema({
            keyword,
            dataProp: i,
            dataPropType: util_1.Type.Num
          }, valid);
          gen.if((0, codegen_1.not)(valid), notValid);
        });
      }
    }
    exports.validateArray = validateArray;
    function validateUnion(cxt) {
      const { gen, schema, keyword, it } = cxt;
      if (!Array.isArray(schema))
        throw new Error("ajv implementation error");
      const alwaysValid = schema.some((sch) => (0, util_1.alwaysValidSchema)(it, sch));
      if (alwaysValid && !it.opts.unevaluated)
        return;
      const valid = gen.let("valid", false);
      const schValid = gen.name("_valid");
      gen.block(() => schema.forEach((_sch, i) => {
        const schCxt = cxt.subschema({
          keyword,
          schemaProp: i,
          compositeRule: true
        }, schValid);
        gen.assign(valid, (0, codegen_1._)`${valid} || ${schValid}`);
        const merged = cxt.mergeValidEvaluated(schCxt, schValid);
        if (!merged)
          gen.if((0, codegen_1.not)(valid));
      }));
      cxt.result(valid, () => cxt.reset(), () => cxt.error(true));
    }
    exports.validateUnion = validateUnion;
  }
});

// node_modules/ajv/dist/compile/validate/keyword.js
var require_keyword = __commonJS({
  "node_modules/ajv/dist/compile/validate/keyword.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.validateKeywordUsage = exports.validSchemaType = exports.funcKeywordCode = exports.macroKeywordCode = void 0;
    var codegen_1 = require_codegen();
    var names_1 = require_names();
    var code_1 = require_code2();
    var errors_1 = require_errors();
    function macroKeywordCode(cxt, def) {
      const { gen, keyword, schema, parentSchema, it } = cxt;
      const macroSchema = def.macro.call(it.self, schema, parentSchema, it);
      const schemaRef = useKeyword(gen, keyword, macroSchema);
      if (it.opts.validateSchema !== false)
        it.self.validateSchema(macroSchema, true);
      const valid = gen.name("valid");
      cxt.subschema({
        schema: macroSchema,
        schemaPath: codegen_1.nil,
        errSchemaPath: `${it.errSchemaPath}/${keyword}`,
        topSchemaRef: schemaRef,
        compositeRule: true
      }, valid);
      cxt.pass(valid, () => cxt.error(true));
    }
    exports.macroKeywordCode = macroKeywordCode;
    function funcKeywordCode(cxt, def) {
      var _a;
      const { gen, keyword, schema, parentSchema, $data, it } = cxt;
      checkAsyncKeyword(it, def);
      const validate2 = !$data && def.compile ? def.compile.call(it.self, schema, parentSchema, it) : def.validate;
      const validateRef = useKeyword(gen, keyword, validate2);
      const valid = gen.let("valid");
      cxt.block$data(valid, validateKeyword);
      cxt.ok((_a = def.valid) !== null && _a !== void 0 ? _a : valid);
      function validateKeyword() {
        if (def.errors === false) {
          assignValid();
          if (def.modifying)
            modifyData(cxt);
          reportErrs(() => cxt.error());
        } else {
          const ruleErrs = def.async ? validateAsync2() : validateSync();
          if (def.modifying)
            modifyData(cxt);
          reportErrs(() => addErrs(cxt, ruleErrs));
        }
      }
      function validateAsync2() {
        const ruleErrs = gen.let("ruleErrs", null);
        gen.try(() => assignValid((0, codegen_1._)`await `), (e) => gen.assign(valid, false).if((0, codegen_1._)`${e} instanceof ${it.ValidationError}`, () => gen.assign(ruleErrs, (0, codegen_1._)`${e}.errors`), () => gen.throw(e)));
        return ruleErrs;
      }
      function validateSync() {
        const validateErrs = (0, codegen_1._)`${validateRef}.errors`;
        gen.assign(validateErrs, null);
        assignValid(codegen_1.nil);
        return validateErrs;
      }
      function assignValid(_await = def.async ? (0, codegen_1._)`await ` : codegen_1.nil) {
        const passCxt = it.opts.passContext ? names_1.default.this : names_1.default.self;
        const passSchema = !("compile" in def && !$data || def.schema === false);
        gen.assign(valid, (0, codegen_1._)`${_await}${(0, code_1.callValidateCode)(cxt, validateRef, passCxt, passSchema)}`, def.modifying);
      }
      function reportErrs(errors) {
        var _a2;
        gen.if((0, codegen_1.not)((_a2 = def.valid) !== null && _a2 !== void 0 ? _a2 : valid), errors);
      }
    }
    exports.funcKeywordCode = funcKeywordCode;
    function modifyData(cxt) {
      const { gen, data, it } = cxt;
      gen.if(it.parentData, () => gen.assign(data, (0, codegen_1._)`${it.parentData}[${it.parentDataProperty}]`));
    }
    function addErrs(cxt, errs) {
      const { gen } = cxt;
      gen.if((0, codegen_1._)`Array.isArray(${errs})`, () => {
        gen.assign(names_1.default.vErrors, (0, codegen_1._)`${names_1.default.vErrors} === null ? ${errs} : ${names_1.default.vErrors}.concat(${errs})`).assign(names_1.default.errors, (0, codegen_1._)`${names_1.default.vErrors}.length`);
        (0, errors_1.extendErrors)(cxt);
      }, () => cxt.error());
    }
    function checkAsyncKeyword({ schemaEnv }, def) {
      if (def.async && !schemaEnv.$async)
        throw new Error("async keyword in sync schema");
    }
    function useKeyword(gen, keyword, result) {
      if (result === void 0)
        throw new Error(`keyword "${keyword}" failed to compile`);
      return gen.scopeValue("keyword", typeof result == "function" ? { ref: result } : { ref: result, code: (0, codegen_1.stringify)(result) });
    }
    function validSchemaType(schema, schemaType, allowUndefined = false) {
      return !schemaType.length || schemaType.some((st) => st === "array" ? Array.isArray(schema) : st === "object" ? schema && typeof schema == "object" && !Array.isArray(schema) : typeof schema == st || allowUndefined && typeof schema == "undefined");
    }
    exports.validSchemaType = validSchemaType;
    function validateKeywordUsage({ schema, opts, self, errSchemaPath }, def, keyword) {
      if (Array.isArray(def.keyword) ? !def.keyword.includes(keyword) : def.keyword !== keyword) {
        throw new Error("ajv implementation error");
      }
      const deps = def.dependencies;
      if (deps === null || deps === void 0 ? void 0 : deps.some((kwd) => !Object.prototype.hasOwnProperty.call(schema, kwd))) {
        throw new Error(`parent schema must have dependencies of ${keyword}: ${deps.join(",")}`);
      }
      if (def.validateSchema) {
        const valid = def.validateSchema(schema[keyword]);
        if (!valid) {
          const msg = `keyword "${keyword}" value is invalid at path "${errSchemaPath}": ` + self.errorsText(def.validateSchema.errors);
          if (opts.validateSchema === "log")
            self.logger.error(msg);
          else
            throw new Error(msg);
        }
      }
    }
    exports.validateKeywordUsage = validateKeywordUsage;
  }
});

// node_modules/ajv/dist/compile/validate/subschema.js
var require_subschema = __commonJS({
  "node_modules/ajv/dist/compile/validate/subschema.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.extendSubschemaMode = exports.extendSubschemaData = exports.getSubschema = void 0;
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    function getSubschema(it, { keyword, schemaProp, schema, schemaPath, errSchemaPath, topSchemaRef }) {
      if (keyword !== void 0 && schema !== void 0) {
        throw new Error('both "keyword" and "schema" passed, only one allowed');
      }
      if (keyword !== void 0) {
        const sch = it.schema[keyword];
        return schemaProp === void 0 ? {
          schema: sch,
          schemaPath: (0, codegen_1._)`${it.schemaPath}${(0, codegen_1.getProperty)(keyword)}`,
          errSchemaPath: `${it.errSchemaPath}/${keyword}`
        } : {
          schema: sch[schemaProp],
          schemaPath: (0, codegen_1._)`${it.schemaPath}${(0, codegen_1.getProperty)(keyword)}${(0, codegen_1.getProperty)(schemaProp)}`,
          errSchemaPath: `${it.errSchemaPath}/${keyword}/${(0, util_1.escapeFragment)(schemaProp)}`
        };
      }
      if (schema !== void 0) {
        if (schemaPath === void 0 || errSchemaPath === void 0 || topSchemaRef === void 0) {
          throw new Error('"schemaPath", "errSchemaPath" and "topSchemaRef" are required with "schema"');
        }
        return {
          schema,
          schemaPath,
          topSchemaRef,
          errSchemaPath
        };
      }
      throw new Error('either "keyword" or "schema" must be passed');
    }
    exports.getSubschema = getSubschema;
    function extendSubschemaData(subschema, it, { dataProp, dataPropType: dpType, data, dataTypes, propertyName }) {
      if (data !== void 0 && dataProp !== void 0) {
        throw new Error('both "data" and "dataProp" passed, only one allowed');
      }
      const { gen } = it;
      if (dataProp !== void 0) {
        const { errorPath, dataPathArr, opts } = it;
        const nextData = gen.let("data", (0, codegen_1._)`${it.data}${(0, codegen_1.getProperty)(dataProp)}`, true);
        dataContextProps(nextData);
        subschema.errorPath = (0, codegen_1.str)`${errorPath}${(0, util_1.getErrorPath)(dataProp, dpType, opts.jsPropertySyntax)}`;
        subschema.parentDataProperty = (0, codegen_1._)`${dataProp}`;
        subschema.dataPathArr = [...dataPathArr, subschema.parentDataProperty];
      }
      if (data !== void 0) {
        const nextData = data instanceof codegen_1.Name ? data : gen.let("data", data, true);
        dataContextProps(nextData);
        if (propertyName !== void 0)
          subschema.propertyName = propertyName;
      }
      if (dataTypes)
        subschema.dataTypes = dataTypes;
      function dataContextProps(_nextData) {
        subschema.data = _nextData;
        subschema.dataLevel = it.dataLevel + 1;
        subschema.dataTypes = [];
        it.definedProperties = /* @__PURE__ */ new Set();
        subschema.parentData = it.data;
        subschema.dataNames = [...it.dataNames, _nextData];
      }
    }
    exports.extendSubschemaData = extendSubschemaData;
    function extendSubschemaMode(subschema, { jtdDiscriminator, jtdMetadata, compositeRule, createErrors, allErrors }) {
      if (compositeRule !== void 0)
        subschema.compositeRule = compositeRule;
      if (createErrors !== void 0)
        subschema.createErrors = createErrors;
      if (allErrors !== void 0)
        subschema.allErrors = allErrors;
      subschema.jtdDiscriminator = jtdDiscriminator;
      subschema.jtdMetadata = jtdMetadata;
    }
    exports.extendSubschemaMode = extendSubschemaMode;
  }
});

// node_modules/fast-deep-equal/index.js
var require_fast_deep_equal = __commonJS({
  "node_modules/fast-deep-equal/index.js"(exports, module) {
    "use strict";
    module.exports = function equal(a, b) {
      if (a === b) return true;
      if (a && b && typeof a == "object" && typeof b == "object") {
        if (a.constructor !== b.constructor) return false;
        var length, i, keys;
        if (Array.isArray(a)) {
          length = a.length;
          if (length != b.length) return false;
          for (i = length; i-- !== 0; )
            if (!equal(a[i], b[i])) return false;
          return true;
        }
        if (a.constructor === RegExp) return a.source === b.source && a.flags === b.flags;
        if (a.valueOf !== Object.prototype.valueOf) return a.valueOf() === b.valueOf();
        if (a.toString !== Object.prototype.toString) return a.toString() === b.toString();
        keys = Object.keys(a);
        length = keys.length;
        if (length !== Object.keys(b).length) return false;
        for (i = length; i-- !== 0; )
          if (!Object.prototype.hasOwnProperty.call(b, keys[i])) return false;
        for (i = length; i-- !== 0; ) {
          var key = keys[i];
          if (!equal(a[key], b[key])) return false;
        }
        return true;
      }
      return a !== a && b !== b;
    };
  }
});

// node_modules/json-schema-traverse/index.js
var require_json_schema_traverse = __commonJS({
  "node_modules/json-schema-traverse/index.js"(exports, module) {
    "use strict";
    var traverse = module.exports = function(schema, opts, cb) {
      if (typeof opts == "function") {
        cb = opts;
        opts = {};
      }
      cb = opts.cb || cb;
      var pre = typeof cb == "function" ? cb : cb.pre || function() {
      };
      var post = cb.post || function() {
      };
      _traverse(opts, pre, post, schema, "", schema);
    };
    traverse.keywords = {
      additionalItems: true,
      items: true,
      contains: true,
      additionalProperties: true,
      propertyNames: true,
      not: true,
      if: true,
      then: true,
      else: true
    };
    traverse.arrayKeywords = {
      items: true,
      allOf: true,
      anyOf: true,
      oneOf: true
    };
    traverse.propsKeywords = {
      $defs: true,
      definitions: true,
      properties: true,
      patternProperties: true,
      dependencies: true
    };
    traverse.skipKeywords = {
      default: true,
      enum: true,
      const: true,
      required: true,
      maximum: true,
      minimum: true,
      exclusiveMaximum: true,
      exclusiveMinimum: true,
      multipleOf: true,
      maxLength: true,
      minLength: true,
      pattern: true,
      format: true,
      maxItems: true,
      minItems: true,
      uniqueItems: true,
      maxProperties: true,
      minProperties: true
    };
    function _traverse(opts, pre, post, schema, jsonPtr, rootSchema, parentJsonPtr, parentKeyword, parentSchema, keyIndex) {
      if (schema && typeof schema == "object" && !Array.isArray(schema)) {
        pre(schema, jsonPtr, rootSchema, parentJsonPtr, parentKeyword, parentSchema, keyIndex);
        for (var key in schema) {
          var sch = schema[key];
          if (Array.isArray(sch)) {
            if (key in traverse.arrayKeywords) {
              for (var i = 0; i < sch.length; i++)
                _traverse(opts, pre, post, sch[i], jsonPtr + "/" + key + "/" + i, rootSchema, jsonPtr, key, schema, i);
            }
          } else if (key in traverse.propsKeywords) {
            if (sch && typeof sch == "object") {
              for (var prop in sch)
                _traverse(opts, pre, post, sch[prop], jsonPtr + "/" + key + "/" + escapeJsonPtr(prop), rootSchema, jsonPtr, key, schema, prop);
            }
          } else if (key in traverse.keywords || opts.allKeys && !(key in traverse.skipKeywords)) {
            _traverse(opts, pre, post, sch, jsonPtr + "/" + key, rootSchema, jsonPtr, key, schema);
          }
        }
        post(schema, jsonPtr, rootSchema, parentJsonPtr, parentKeyword, parentSchema, keyIndex);
      }
    }
    function escapeJsonPtr(str) {
      return str.replace(/~/g, "~0").replace(/\//g, "~1");
    }
  }
});

// node_modules/ajv/dist/compile/resolve.js
var require_resolve = __commonJS({
  "node_modules/ajv/dist/compile/resolve.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.getSchemaRefs = exports.resolveUrl = exports.normalizeId = exports._getFullPath = exports.getFullPath = exports.inlineRef = void 0;
    var util_1 = require_util();
    var equal = require_fast_deep_equal();
    var traverse = require_json_schema_traverse();
    var SIMPLE_INLINED = /* @__PURE__ */ new Set([
      "type",
      "format",
      "pattern",
      "maxLength",
      "minLength",
      "maxProperties",
      "minProperties",
      "maxItems",
      "minItems",
      "maximum",
      "minimum",
      "uniqueItems",
      "multipleOf",
      "required",
      "enum",
      "const"
    ]);
    function inlineRef(schema, limit = true) {
      if (typeof schema == "boolean")
        return true;
      if (limit === true)
        return !hasRef(schema);
      if (!limit)
        return false;
      return countKeys(schema) <= limit;
    }
    exports.inlineRef = inlineRef;
    var REF_KEYWORDS = /* @__PURE__ */ new Set([
      "$ref",
      "$recursiveRef",
      "$recursiveAnchor",
      "$dynamicRef",
      "$dynamicAnchor"
    ]);
    function hasRef(schema) {
      for (const key in schema) {
        if (REF_KEYWORDS.has(key))
          return true;
        const sch = schema[key];
        if (Array.isArray(sch) && sch.some(hasRef))
          return true;
        if (typeof sch == "object" && hasRef(sch))
          return true;
      }
      return false;
    }
    function countKeys(schema) {
      let count2 = 0;
      for (const key in schema) {
        if (key === "$ref")
          return Infinity;
        count2++;
        if (SIMPLE_INLINED.has(key))
          continue;
        if (typeof schema[key] == "object") {
          (0, util_1.eachItem)(schema[key], (sch) => count2 += countKeys(sch));
        }
        if (count2 === Infinity)
          return Infinity;
      }
      return count2;
    }
    function getFullPath(resolver, id = "", normalize) {
      if (normalize !== false)
        id = normalizeId(id);
      const p = resolver.parse(id);
      return _getFullPath(resolver, p);
    }
    exports.getFullPath = getFullPath;
    function _getFullPath(resolver, p) {
      const serialized = resolver.serialize(p);
      return serialized.split("#")[0] + "#";
    }
    exports._getFullPath = _getFullPath;
    var TRAILING_SLASH_HASH = /#\/?$/;
    function normalizeId(id) {
      return id ? id.replace(TRAILING_SLASH_HASH, "") : "";
    }
    exports.normalizeId = normalizeId;
    function resolveUrl(resolver, baseId, id) {
      id = normalizeId(id);
      return resolver.resolve(baseId, id);
    }
    exports.resolveUrl = resolveUrl;
    var ANCHOR = /^[a-z_][-a-z0-9._]*$/i;
    function getSchemaRefs(schema, baseId) {
      if (typeof schema == "boolean")
        return {};
      const { schemaId, uriResolver } = this.opts;
      const schId = normalizeId(schema[schemaId] || baseId);
      const baseIds = { "": schId };
      const pathPrefix = getFullPath(uriResolver, schId, false);
      const localRefs = {};
      const schemaRefs = /* @__PURE__ */ new Set();
      traverse(schema, { allKeys: true }, (sch, jsonPtr, _, parentJsonPtr) => {
        if (parentJsonPtr === void 0)
          return;
        const fullPath = pathPrefix + jsonPtr;
        let innerBaseId = baseIds[parentJsonPtr];
        if (typeof sch[schemaId] == "string")
          innerBaseId = addRef.call(this, sch[schemaId]);
        addAnchor.call(this, sch.$anchor);
        addAnchor.call(this, sch.$dynamicAnchor);
        baseIds[jsonPtr] = innerBaseId;
        function addRef(ref) {
          const _resolve = this.opts.uriResolver.resolve;
          ref = normalizeId(innerBaseId ? _resolve(innerBaseId, ref) : ref);
          if (schemaRefs.has(ref))
            throw ambiguos(ref);
          schemaRefs.add(ref);
          let schOrRef = this.refs[ref];
          if (typeof schOrRef == "string")
            schOrRef = this.refs[schOrRef];
          if (typeof schOrRef == "object") {
            checkAmbiguosRef(sch, schOrRef.schema, ref);
          } else if (ref !== normalizeId(fullPath)) {
            if (ref[0] === "#") {
              checkAmbiguosRef(sch, localRefs[ref], ref);
              localRefs[ref] = sch;
            } else {
              this.refs[ref] = fullPath;
            }
          }
          return ref;
        }
        function addAnchor(anchor) {
          if (typeof anchor == "string") {
            if (!ANCHOR.test(anchor))
              throw new Error(`invalid anchor "${anchor}"`);
            addRef.call(this, `#${anchor}`);
          }
        }
      });
      return localRefs;
      function checkAmbiguosRef(sch1, sch2, ref) {
        if (sch2 !== void 0 && !equal(sch1, sch2))
          throw ambiguos(ref);
      }
      function ambiguos(ref) {
        return new Error(`reference "${ref}" resolves to more than one schema`);
      }
    }
    exports.getSchemaRefs = getSchemaRefs;
  }
});

// node_modules/ajv/dist/compile/validate/index.js
var require_validate = __commonJS({
  "node_modules/ajv/dist/compile/validate/index.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.getData = exports.KeywordCxt = exports.validateFunctionCode = void 0;
    var boolSchema_1 = require_boolSchema();
    var dataType_1 = require_dataType();
    var applicability_1 = require_applicability();
    var dataType_2 = require_dataType();
    var defaults_1 = require_defaults();
    var keyword_1 = require_keyword();
    var subschema_1 = require_subschema();
    var codegen_1 = require_codegen();
    var names_1 = require_names();
    var resolve_1 = require_resolve();
    var util_1 = require_util();
    var errors_1 = require_errors();
    function validateFunctionCode(it) {
      if (isSchemaObj(it)) {
        checkKeywords(it);
        if (schemaCxtHasRules(it)) {
          topSchemaObjCode(it);
          return;
        }
      }
      validateFunction(it, () => (0, boolSchema_1.topBoolOrEmptySchema)(it));
    }
    exports.validateFunctionCode = validateFunctionCode;
    function validateFunction({ gen, validateName, schema, schemaEnv, opts }, body) {
      if (opts.code.es5) {
        gen.func(validateName, (0, codegen_1._)`${names_1.default.data}, ${names_1.default.valCxt}`, schemaEnv.$async, () => {
          gen.code((0, codegen_1._)`"use strict"; ${funcSourceUrl(schema, opts)}`);
          destructureValCxtES5(gen, opts);
          gen.code(body);
        });
      } else {
        gen.func(validateName, (0, codegen_1._)`${names_1.default.data}, ${destructureValCxt(opts)}`, schemaEnv.$async, () => gen.code(funcSourceUrl(schema, opts)).code(body));
      }
    }
    function destructureValCxt(opts) {
      return (0, codegen_1._)`{${names_1.default.instancePath}="", ${names_1.default.parentData}, ${names_1.default.parentDataProperty}, ${names_1.default.rootData}=${names_1.default.data}${opts.dynamicRef ? (0, codegen_1._)`, ${names_1.default.dynamicAnchors}={}` : codegen_1.nil}}={}`;
    }
    function destructureValCxtES5(gen, opts) {
      gen.if(names_1.default.valCxt, () => {
        gen.var(names_1.default.instancePath, (0, codegen_1._)`${names_1.default.valCxt}.${names_1.default.instancePath}`);
        gen.var(names_1.default.parentData, (0, codegen_1._)`${names_1.default.valCxt}.${names_1.default.parentData}`);
        gen.var(names_1.default.parentDataProperty, (0, codegen_1._)`${names_1.default.valCxt}.${names_1.default.parentDataProperty}`);
        gen.var(names_1.default.rootData, (0, codegen_1._)`${names_1.default.valCxt}.${names_1.default.rootData}`);
        if (opts.dynamicRef)
          gen.var(names_1.default.dynamicAnchors, (0, codegen_1._)`${names_1.default.valCxt}.${names_1.default.dynamicAnchors}`);
      }, () => {
        gen.var(names_1.default.instancePath, (0, codegen_1._)`""`);
        gen.var(names_1.default.parentData, (0, codegen_1._)`undefined`);
        gen.var(names_1.default.parentDataProperty, (0, codegen_1._)`undefined`);
        gen.var(names_1.default.rootData, names_1.default.data);
        if (opts.dynamicRef)
          gen.var(names_1.default.dynamicAnchors, (0, codegen_1._)`{}`);
      });
    }
    function topSchemaObjCode(it) {
      const { schema, opts, gen } = it;
      validateFunction(it, () => {
        if (opts.$comment && schema.$comment)
          commentKeyword(it);
        checkNoDefault(it);
        gen.let(names_1.default.vErrors, null);
        gen.let(names_1.default.errors, 0);
        if (opts.unevaluated)
          resetEvaluated(it);
        typeAndKeywords(it);
        returnResults(it);
      });
      return;
    }
    function resetEvaluated(it) {
      const { gen, validateName } = it;
      it.evaluated = gen.const("evaluated", (0, codegen_1._)`${validateName}.evaluated`);
      gen.if((0, codegen_1._)`${it.evaluated}.dynamicProps`, () => gen.assign((0, codegen_1._)`${it.evaluated}.props`, (0, codegen_1._)`undefined`));
      gen.if((0, codegen_1._)`${it.evaluated}.dynamicItems`, () => gen.assign((0, codegen_1._)`${it.evaluated}.items`, (0, codegen_1._)`undefined`));
    }
    function funcSourceUrl(schema, opts) {
      const schId = typeof schema == "object" && schema[opts.schemaId];
      return schId && (opts.code.source || opts.code.process) ? (0, codegen_1._)`/*# sourceURL=${schId} */` : codegen_1.nil;
    }
    function subschemaCode(it, valid) {
      if (isSchemaObj(it)) {
        checkKeywords(it);
        if (schemaCxtHasRules(it)) {
          subSchemaObjCode(it, valid);
          return;
        }
      }
      (0, boolSchema_1.boolOrEmptySchema)(it, valid);
    }
    function schemaCxtHasRules({ schema, self }) {
      if (typeof schema == "boolean")
        return !schema;
      for (const key in schema)
        if (self.RULES.all[key])
          return true;
      return false;
    }
    function isSchemaObj(it) {
      return typeof it.schema != "boolean";
    }
    function subSchemaObjCode(it, valid) {
      const { schema, gen, opts } = it;
      if (opts.$comment && schema.$comment)
        commentKeyword(it);
      updateContext(it);
      checkAsyncSchema(it);
      const errsCount = gen.const("_errs", names_1.default.errors);
      typeAndKeywords(it, errsCount);
      gen.var(valid, (0, codegen_1._)`${errsCount} === ${names_1.default.errors}`);
    }
    function checkKeywords(it) {
      (0, util_1.checkUnknownRules)(it);
      checkRefsAndKeywords(it);
    }
    function typeAndKeywords(it, errsCount) {
      if (it.opts.jtd)
        return schemaKeywords(it, [], false, errsCount);
      const types = (0, dataType_1.getSchemaTypes)(it.schema);
      const checkedTypes = (0, dataType_1.coerceAndCheckDataType)(it, types);
      schemaKeywords(it, types, !checkedTypes, errsCount);
    }
    function checkRefsAndKeywords(it) {
      const { schema, errSchemaPath, opts, self } = it;
      if (schema.$ref && opts.ignoreKeywordsWithRef && (0, util_1.schemaHasRulesButRef)(schema, self.RULES)) {
        self.logger.warn(`$ref: keywords ignored in schema at path "${errSchemaPath}"`);
      }
    }
    function checkNoDefault(it) {
      const { schema, opts } = it;
      if (schema.default !== void 0 && opts.useDefaults && opts.strictSchema) {
        (0, util_1.checkStrictMode)(it, "default is ignored in the schema root");
      }
    }
    function updateContext(it) {
      const schId = it.schema[it.opts.schemaId];
      if (schId)
        it.baseId = (0, resolve_1.resolveUrl)(it.opts.uriResolver, it.baseId, schId);
    }
    function checkAsyncSchema(it) {
      if (it.schema.$async && !it.schemaEnv.$async)
        throw new Error("async schema in sync schema");
    }
    function commentKeyword({ gen, schemaEnv, schema, errSchemaPath, opts }) {
      const msg = schema.$comment;
      if (opts.$comment === true) {
        gen.code((0, codegen_1._)`${names_1.default.self}.logger.log(${msg})`);
      } else if (typeof opts.$comment == "function") {
        const schemaPath = (0, codegen_1.str)`${errSchemaPath}/$comment`;
        const rootName = gen.scopeValue("root", { ref: schemaEnv.root });
        gen.code((0, codegen_1._)`${names_1.default.self}.opts.$comment(${msg}, ${schemaPath}, ${rootName}.schema)`);
      }
    }
    function returnResults(it) {
      const { gen, schemaEnv, validateName, ValidationError, opts } = it;
      if (schemaEnv.$async) {
        gen.if((0, codegen_1._)`${names_1.default.errors} === 0`, () => gen.return(names_1.default.data), () => gen.throw((0, codegen_1._)`new ${ValidationError}(${names_1.default.vErrors})`));
      } else {
        gen.assign((0, codegen_1._)`${validateName}.errors`, names_1.default.vErrors);
        if (opts.unevaluated)
          assignEvaluated(it);
        gen.return((0, codegen_1._)`${names_1.default.errors} === 0`);
      }
    }
    function assignEvaluated({ gen, evaluated, props, items }) {
      if (props instanceof codegen_1.Name)
        gen.assign((0, codegen_1._)`${evaluated}.props`, props);
      if (items instanceof codegen_1.Name)
        gen.assign((0, codegen_1._)`${evaluated}.items`, items);
    }
    function schemaKeywords(it, types, typeErrors, errsCount) {
      const { gen, schema, data, allErrors, opts, self } = it;
      const { RULES } = self;
      if (schema.$ref && (opts.ignoreKeywordsWithRef || !(0, util_1.schemaHasRulesButRef)(schema, RULES))) {
        gen.block(() => keywordCode(it, "$ref", RULES.all.$ref.definition));
        return;
      }
      if (!opts.jtd)
        checkStrictTypes(it, types);
      gen.block(() => {
        for (const group of RULES.rules)
          groupKeywords(group);
        groupKeywords(RULES.post);
      });
      function groupKeywords(group) {
        if (!(0, applicability_1.shouldUseGroup)(schema, group))
          return;
        if (group.type) {
          gen.if((0, dataType_2.checkDataType)(group.type, data, opts.strictNumbers));
          iterateKeywords(it, group);
          if (types.length === 1 && types[0] === group.type && typeErrors) {
            gen.else();
            (0, dataType_2.reportTypeError)(it);
          }
          gen.endIf();
        } else {
          iterateKeywords(it, group);
        }
        if (!allErrors)
          gen.if((0, codegen_1._)`${names_1.default.errors} === ${errsCount || 0}`);
      }
    }
    function iterateKeywords(it, group) {
      const { gen, schema, opts: { useDefaults } } = it;
      if (useDefaults)
        (0, defaults_1.assignDefaults)(it, group.type);
      gen.block(() => {
        for (const rule of group.rules) {
          if ((0, applicability_1.shouldUseRule)(schema, rule)) {
            keywordCode(it, rule.keyword, rule.definition, group.type);
          }
        }
      });
    }
    function checkStrictTypes(it, types) {
      if (it.schemaEnv.meta || !it.opts.strictTypes)
        return;
      checkContextTypes(it, types);
      if (!it.opts.allowUnionTypes)
        checkMultipleTypes(it, types);
      checkKeywordTypes(it, it.dataTypes);
    }
    function checkContextTypes(it, types) {
      if (!types.length)
        return;
      if (!it.dataTypes.length) {
        it.dataTypes = types;
        return;
      }
      types.forEach((t) => {
        if (!includesType(it.dataTypes, t)) {
          strictTypesError(it, `type "${t}" not allowed by context "${it.dataTypes.join(",")}"`);
        }
      });
      narrowSchemaTypes(it, types);
    }
    function checkMultipleTypes(it, ts) {
      if (ts.length > 1 && !(ts.length === 2 && ts.includes("null"))) {
        strictTypesError(it, "use allowUnionTypes to allow union type keyword");
      }
    }
    function checkKeywordTypes(it, ts) {
      const rules = it.self.RULES.all;
      for (const keyword in rules) {
        const rule = rules[keyword];
        if (typeof rule == "object" && (0, applicability_1.shouldUseRule)(it.schema, rule)) {
          const { type } = rule.definition;
          if (type.length && !type.some((t) => hasApplicableType(ts, t))) {
            strictTypesError(it, `missing type "${type.join(",")}" for keyword "${keyword}"`);
          }
        }
      }
    }
    function hasApplicableType(schTs, kwdT) {
      return schTs.includes(kwdT) || kwdT === "number" && schTs.includes("integer");
    }
    function includesType(ts, t) {
      return ts.includes(t) || t === "integer" && ts.includes("number");
    }
    function narrowSchemaTypes(it, withTypes) {
      const ts = [];
      for (const t of it.dataTypes) {
        if (includesType(withTypes, t))
          ts.push(t);
        else if (withTypes.includes("integer") && t === "number")
          ts.push("integer");
      }
      it.dataTypes = ts;
    }
    function strictTypesError(it, msg) {
      const schemaPath = it.schemaEnv.baseId + it.errSchemaPath;
      msg += ` at "${schemaPath}" (strictTypes)`;
      (0, util_1.checkStrictMode)(it, msg, it.opts.strictTypes);
    }
    var KeywordCxt = class {
      constructor(it, def, keyword) {
        (0, keyword_1.validateKeywordUsage)(it, def, keyword);
        this.gen = it.gen;
        this.allErrors = it.allErrors;
        this.keyword = keyword;
        this.data = it.data;
        this.schema = it.schema[keyword];
        this.$data = def.$data && it.opts.$data && this.schema && this.schema.$data;
        this.schemaValue = (0, util_1.schemaRefOrVal)(it, this.schema, keyword, this.$data);
        this.schemaType = def.schemaType;
        this.parentSchema = it.schema;
        this.params = {};
        this.it = it;
        this.def = def;
        if (this.$data) {
          this.schemaCode = it.gen.const("vSchema", getData(this.$data, it));
        } else {
          this.schemaCode = this.schemaValue;
          if (!(0, keyword_1.validSchemaType)(this.schema, def.schemaType, def.allowUndefined)) {
            throw new Error(`${keyword} value must be ${JSON.stringify(def.schemaType)}`);
          }
        }
        if ("code" in def ? def.trackErrors : def.errors !== false) {
          this.errsCount = it.gen.const("_errs", names_1.default.errors);
        }
      }
      result(condition, successAction, failAction) {
        this.failResult((0, codegen_1.not)(condition), successAction, failAction);
      }
      failResult(condition, successAction, failAction) {
        this.gen.if(condition);
        if (failAction)
          failAction();
        else
          this.error();
        if (successAction) {
          this.gen.else();
          successAction();
          if (this.allErrors)
            this.gen.endIf();
        } else {
          if (this.allErrors)
            this.gen.endIf();
          else
            this.gen.else();
        }
      }
      pass(condition, failAction) {
        this.failResult((0, codegen_1.not)(condition), void 0, failAction);
      }
      fail(condition) {
        if (condition === void 0) {
          this.error();
          if (!this.allErrors)
            this.gen.if(false);
          return;
        }
        this.gen.if(condition);
        this.error();
        if (this.allErrors)
          this.gen.endIf();
        else
          this.gen.else();
      }
      fail$data(condition) {
        if (!this.$data)
          return this.fail(condition);
        const { schemaCode } = this;
        this.fail((0, codegen_1._)`${schemaCode} !== undefined && (${(0, codegen_1.or)(this.invalid$data(), condition)})`);
      }
      error(append, errorParams, errorPaths) {
        if (errorParams) {
          this.setParams(errorParams);
          this._error(append, errorPaths);
          this.setParams({});
          return;
        }
        this._error(append, errorPaths);
      }
      _error(append, errorPaths) {
        ;
        (append ? errors_1.reportExtraError : errors_1.reportError)(this, this.def.error, errorPaths);
      }
      $dataError() {
        (0, errors_1.reportError)(this, this.def.$dataError || errors_1.keyword$DataError);
      }
      reset() {
        if (this.errsCount === void 0)
          throw new Error('add "trackErrors" to keyword definition');
        (0, errors_1.resetErrorsCount)(this.gen, this.errsCount);
      }
      ok(cond) {
        if (!this.allErrors)
          this.gen.if(cond);
      }
      setParams(obj, assign) {
        if (assign)
          Object.assign(this.params, obj);
        else
          this.params = obj;
      }
      block$data(valid, codeBlock, $dataValid = codegen_1.nil) {
        this.gen.block(() => {
          this.check$data(valid, $dataValid);
          codeBlock();
        });
      }
      check$data(valid = codegen_1.nil, $dataValid = codegen_1.nil) {
        if (!this.$data)
          return;
        const { gen, schemaCode, schemaType, def } = this;
        gen.if((0, codegen_1.or)((0, codegen_1._)`${schemaCode} === undefined`, $dataValid));
        if (valid !== codegen_1.nil)
          gen.assign(valid, true);
        if (schemaType.length || def.validateSchema) {
          gen.elseIf(this.invalid$data());
          this.$dataError();
          if (valid !== codegen_1.nil)
            gen.assign(valid, false);
        }
        gen.else();
      }
      invalid$data() {
        const { gen, schemaCode, schemaType, def, it } = this;
        return (0, codegen_1.or)(wrong$DataType(), invalid$DataSchema());
        function wrong$DataType() {
          if (schemaType.length) {
            if (!(schemaCode instanceof codegen_1.Name))
              throw new Error("ajv implementation error");
            const st = Array.isArray(schemaType) ? schemaType : [schemaType];
            return (0, codegen_1._)`${(0, dataType_2.checkDataTypes)(st, schemaCode, it.opts.strictNumbers, dataType_2.DataType.Wrong)}`;
          }
          return codegen_1.nil;
        }
        function invalid$DataSchema() {
          if (def.validateSchema) {
            const validateSchemaRef = gen.scopeValue("validate$data", { ref: def.validateSchema });
            return (0, codegen_1._)`!${validateSchemaRef}(${schemaCode})`;
          }
          return codegen_1.nil;
        }
      }
      subschema(appl, valid) {
        const subschema = (0, subschema_1.getSubschema)(this.it, appl);
        (0, subschema_1.extendSubschemaData)(subschema, this.it, appl);
        (0, subschema_1.extendSubschemaMode)(subschema, appl);
        const nextContext = { ...this.it, ...subschema, items: void 0, props: void 0 };
        subschemaCode(nextContext, valid);
        return nextContext;
      }
      mergeEvaluated(schemaCxt, toName) {
        const { it, gen } = this;
        if (!it.opts.unevaluated)
          return;
        if (it.props !== true && schemaCxt.props !== void 0) {
          it.props = util_1.mergeEvaluated.props(gen, schemaCxt.props, it.props, toName);
        }
        if (it.items !== true && schemaCxt.items !== void 0) {
          it.items = util_1.mergeEvaluated.items(gen, schemaCxt.items, it.items, toName);
        }
      }
      mergeValidEvaluated(schemaCxt, valid) {
        const { it, gen } = this;
        if (it.opts.unevaluated && (it.props !== true || it.items !== true)) {
          gen.if(valid, () => this.mergeEvaluated(schemaCxt, codegen_1.Name));
          return true;
        }
      }
    };
    exports.KeywordCxt = KeywordCxt;
    function keywordCode(it, keyword, def, ruleType) {
      const cxt = new KeywordCxt(it, def, keyword);
      if ("code" in def) {
        def.code(cxt, ruleType);
      } else if (cxt.$data && def.validate) {
        (0, keyword_1.funcKeywordCode)(cxt, def);
      } else if ("macro" in def) {
        (0, keyword_1.macroKeywordCode)(cxt, def);
      } else if (def.compile || def.validate) {
        (0, keyword_1.funcKeywordCode)(cxt, def);
      }
    }
    var JSON_POINTER = /^\/(?:[^~]|~0|~1)*$/;
    var RELATIVE_JSON_POINTER = /^([0-9]+)(#|\/(?:[^~]|~0|~1)*)?$/;
    function getData($data, { dataLevel, dataNames, dataPathArr }) {
      let jsonPointer;
      let data;
      if ($data === "")
        return names_1.default.rootData;
      if ($data[0] === "/") {
        if (!JSON_POINTER.test($data))
          throw new Error(`Invalid JSON-pointer: ${$data}`);
        jsonPointer = $data;
        data = names_1.default.rootData;
      } else {
        const matches = RELATIVE_JSON_POINTER.exec($data);
        if (!matches)
          throw new Error(`Invalid JSON-pointer: ${$data}`);
        const up = +matches[1];
        jsonPointer = matches[2];
        if (jsonPointer === "#") {
          if (up >= dataLevel)
            throw new Error(errorMsg("property/index", up));
          return dataPathArr[dataLevel - up];
        }
        if (up > dataLevel)
          throw new Error(errorMsg("data", up));
        data = dataNames[dataLevel - up];
        if (!jsonPointer)
          return data;
      }
      let expr = data;
      const segments = jsonPointer.split("/");
      for (const segment of segments) {
        if (segment) {
          data = (0, codegen_1._)`${data}${(0, codegen_1.getProperty)((0, util_1.unescapeJsonPointer)(segment))}`;
          expr = (0, codegen_1._)`${expr} && ${data}`;
        }
      }
      return expr;
      function errorMsg(pointerType, up) {
        return `Cannot access ${pointerType} ${up} levels up, current level is ${dataLevel}`;
      }
    }
    exports.getData = getData;
  }
});

// node_modules/ajv/dist/runtime/validation_error.js
var require_validation_error = __commonJS({
  "node_modules/ajv/dist/runtime/validation_error.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var ValidationError = class extends Error {
      constructor(errors) {
        super("validation failed");
        this.errors = errors;
        this.ajv = this.validation = true;
      }
    };
    exports.default = ValidationError;
  }
});

// node_modules/ajv/dist/compile/ref_error.js
var require_ref_error = __commonJS({
  "node_modules/ajv/dist/compile/ref_error.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var resolve_1 = require_resolve();
    var MissingRefError = class extends Error {
      constructor(resolver, baseId, ref, msg) {
        super(msg || `can't resolve reference ${ref} from id ${baseId}`);
        this.missingRef = (0, resolve_1.resolveUrl)(resolver, baseId, ref);
        this.missingSchema = (0, resolve_1.normalizeId)((0, resolve_1.getFullPath)(resolver, this.missingRef));
      }
    };
    exports.default = MissingRefError;
  }
});

// node_modules/ajv/dist/compile/index.js
var require_compile = __commonJS({
  "node_modules/ajv/dist/compile/index.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.resolveSchema = exports.getCompilingSchema = exports.resolveRef = exports.compileSchema = exports.SchemaEnv = void 0;
    var codegen_1 = require_codegen();
    var validation_error_1 = require_validation_error();
    var names_1 = require_names();
    var resolve_1 = require_resolve();
    var util_1 = require_util();
    var validate_1 = require_validate();
    var SchemaEnv = class {
      constructor(env) {
        var _a;
        this.refs = {};
        this.dynamicAnchors = {};
        let schema;
        if (typeof env.schema == "object")
          schema = env.schema;
        this.schema = env.schema;
        this.schemaId = env.schemaId;
        this.root = env.root || this;
        this.baseId = (_a = env.baseId) !== null && _a !== void 0 ? _a : (0, resolve_1.normalizeId)(schema === null || schema === void 0 ? void 0 : schema[env.schemaId || "$id"]);
        this.schemaPath = env.schemaPath;
        this.localRefs = env.localRefs;
        this.meta = env.meta;
        this.$async = schema === null || schema === void 0 ? void 0 : schema.$async;
        this.refs = {};
      }
    };
    exports.SchemaEnv = SchemaEnv;
    function compileSchema(sch) {
      const _sch = getCompilingSchema.call(this, sch);
      if (_sch)
        return _sch;
      const rootId = (0, resolve_1.getFullPath)(this.opts.uriResolver, sch.root.baseId);
      const { es5, lines } = this.opts.code;
      const { ownProperties } = this.opts;
      const gen = new codegen_1.CodeGen(this.scope, { es5, lines, ownProperties });
      let _ValidationError;
      if (sch.$async) {
        _ValidationError = gen.scopeValue("Error", {
          ref: validation_error_1.default,
          code: (0, codegen_1._)`require("ajv/dist/runtime/validation_error").default`
        });
      }
      const validateName = gen.scopeName("validate");
      sch.validateName = validateName;
      const schemaCxt = {
        gen,
        allErrors: this.opts.allErrors,
        data: names_1.default.data,
        parentData: names_1.default.parentData,
        parentDataProperty: names_1.default.parentDataProperty,
        dataNames: [names_1.default.data],
        dataPathArr: [codegen_1.nil],
        // TODO can its length be used as dataLevel if nil is removed?
        dataLevel: 0,
        dataTypes: [],
        definedProperties: /* @__PURE__ */ new Set(),
        topSchemaRef: gen.scopeValue("schema", this.opts.code.source === true ? { ref: sch.schema, code: (0, codegen_1.stringify)(sch.schema) } : { ref: sch.schema }),
        validateName,
        ValidationError: _ValidationError,
        schema: sch.schema,
        schemaEnv: sch,
        rootId,
        baseId: sch.baseId || rootId,
        schemaPath: codegen_1.nil,
        errSchemaPath: sch.schemaPath || (this.opts.jtd ? "" : "#"),
        errorPath: (0, codegen_1._)`""`,
        opts: this.opts,
        self: this
      };
      let sourceCode;
      try {
        this._compilations.add(sch);
        (0, validate_1.validateFunctionCode)(schemaCxt);
        gen.optimize(this.opts.code.optimize);
        const validateCode = gen.toString();
        sourceCode = `${gen.scopeRefs(names_1.default.scope)}return ${validateCode}`;
        if (this.opts.code.process)
          sourceCode = this.opts.code.process(sourceCode, sch);
        const makeValidate = new Function(`${names_1.default.self}`, `${names_1.default.scope}`, sourceCode);
        const validate2 = makeValidate(this, this.scope.get());
        this.scope.value(validateName, { ref: validate2 });
        validate2.errors = null;
        validate2.schema = sch.schema;
        validate2.schemaEnv = sch;
        if (sch.$async)
          validate2.$async = true;
        if (this.opts.code.source === true) {
          validate2.source = { validateName, validateCode, scopeValues: gen._values };
        }
        if (this.opts.unevaluated) {
          const { props, items } = schemaCxt;
          validate2.evaluated = {
            props: props instanceof codegen_1.Name ? void 0 : props,
            items: items instanceof codegen_1.Name ? void 0 : items,
            dynamicProps: props instanceof codegen_1.Name,
            dynamicItems: items instanceof codegen_1.Name
          };
          if (validate2.source)
            validate2.source.evaluated = (0, codegen_1.stringify)(validate2.evaluated);
        }
        sch.validate = validate2;
        return sch;
      } catch (e) {
        delete sch.validate;
        delete sch.validateName;
        if (sourceCode)
          this.logger.error("Error compiling schema, function code:", sourceCode);
        throw e;
      } finally {
        this._compilations.delete(sch);
      }
    }
    exports.compileSchema = compileSchema;
    function resolveRef3(root, baseId, ref) {
      var _a;
      ref = (0, resolve_1.resolveUrl)(this.opts.uriResolver, baseId, ref);
      const schOrFunc = root.refs[ref];
      if (schOrFunc)
        return schOrFunc;
      let _sch = resolve.call(this, root, ref);
      if (_sch === void 0) {
        const schema = (_a = root.localRefs) === null || _a === void 0 ? void 0 : _a[ref];
        const { schemaId } = this.opts;
        if (schema)
          _sch = new SchemaEnv({ schema, schemaId, root, baseId });
      }
      if (_sch === void 0)
        return;
      return root.refs[ref] = inlineOrCompile.call(this, _sch);
    }
    exports.resolveRef = resolveRef3;
    function inlineOrCompile(sch) {
      if ((0, resolve_1.inlineRef)(sch.schema, this.opts.inlineRefs))
        return sch.schema;
      return sch.validate ? sch : compileSchema.call(this, sch);
    }
    function getCompilingSchema(schEnv) {
      for (const sch of this._compilations) {
        if (sameSchemaEnv(sch, schEnv))
          return sch;
      }
    }
    exports.getCompilingSchema = getCompilingSchema;
    function sameSchemaEnv(s1, s2) {
      return s1.schema === s2.schema && s1.root === s2.root && s1.baseId === s2.baseId;
    }
    function resolve(root, ref) {
      let sch;
      while (typeof (sch = this.refs[ref]) == "string")
        ref = sch;
      return sch || this.schemas[ref] || resolveSchema.call(this, root, ref);
    }
    function resolveSchema(root, ref) {
      const p = this.opts.uriResolver.parse(ref);
      const refPath = (0, resolve_1._getFullPath)(this.opts.uriResolver, p);
      let baseId = (0, resolve_1.getFullPath)(this.opts.uriResolver, root.baseId, void 0);
      if (Object.keys(root.schema).length > 0 && refPath === baseId) {
        return getJsonPointer.call(this, p, root);
      }
      const id = (0, resolve_1.normalizeId)(refPath);
      const schOrRef = this.refs[id] || this.schemas[id];
      if (typeof schOrRef == "string") {
        const sch = resolveSchema.call(this, root, schOrRef);
        if (typeof (sch === null || sch === void 0 ? void 0 : sch.schema) !== "object")
          return;
        return getJsonPointer.call(this, p, sch);
      }
      if (typeof (schOrRef === null || schOrRef === void 0 ? void 0 : schOrRef.schema) !== "object")
        return;
      if (!schOrRef.validate)
        compileSchema.call(this, schOrRef);
      if (id === (0, resolve_1.normalizeId)(ref)) {
        const { schema } = schOrRef;
        const { schemaId } = this.opts;
        const schId = schema[schemaId];
        if (schId)
          baseId = (0, resolve_1.resolveUrl)(this.opts.uriResolver, baseId, schId);
        return new SchemaEnv({ schema, schemaId, root, baseId });
      }
      return getJsonPointer.call(this, p, schOrRef);
    }
    exports.resolveSchema = resolveSchema;
    var PREVENT_SCOPE_CHANGE = /* @__PURE__ */ new Set([
      "properties",
      "patternProperties",
      "enum",
      "dependencies",
      "definitions"
    ]);
    function getJsonPointer(parsedRef, { baseId, schema, root }) {
      var _a;
      if (((_a = parsedRef.fragment) === null || _a === void 0 ? void 0 : _a[0]) !== "/")
        return;
      for (const part of parsedRef.fragment.slice(1).split("/")) {
        if (typeof schema === "boolean")
          return;
        const partSchema = schema[(0, util_1.unescapeFragment)(part)];
        if (partSchema === void 0)
          return;
        schema = partSchema;
        const schId = typeof schema === "object" && schema[this.opts.schemaId];
        if (!PREVENT_SCOPE_CHANGE.has(part) && schId) {
          baseId = (0, resolve_1.resolveUrl)(this.opts.uriResolver, baseId, schId);
        }
      }
      let env;
      if (typeof schema != "boolean" && schema.$ref && !(0, util_1.schemaHasRulesButRef)(schema, this.RULES)) {
        const $ref = (0, resolve_1.resolveUrl)(this.opts.uriResolver, baseId, schema.$ref);
        env = resolveSchema.call(this, root, $ref);
      }
      const { schemaId } = this.opts;
      env = env || new SchemaEnv({ schema, schemaId, root, baseId });
      if (env.schema !== env.root.schema)
        return env;
      return void 0;
    }
  }
});

// node_modules/ajv/dist/refs/data.json
var require_data = __commonJS({
  "node_modules/ajv/dist/refs/data.json"(exports, module) {
    module.exports = {
      $id: "https://raw.githubusercontent.com/ajv-validator/ajv/master/lib/refs/data.json#",
      description: "Meta-schema for $data reference (JSON AnySchema extension proposal)",
      type: "object",
      required: ["$data"],
      properties: {
        $data: {
          type: "string",
          anyOf: [{ format: "relative-json-pointer" }, { format: "json-pointer" }]
        }
      },
      additionalProperties: false
    };
  }
});

// node_modules/fast-uri/lib/utils.js
var require_utils = __commonJS({
  "node_modules/fast-uri/lib/utils.js"(exports, module) {
    "use strict";
    var isUUID = RegExp.prototype.test.bind(/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/iu);
    var isIPv4 = RegExp.prototype.test.bind(/^(?:(?:25[0-5]|2[0-4]\d|1\d{2}|[1-9]\d|\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d{2}|[1-9]\d|\d)$/u);
    var isPort = RegExp.prototype.test.bind(/^\d*$/u);
    var isHexPair = RegExp.prototype.test.bind(/^[\da-f]{2}$/iu);
    var isUnreserved = RegExp.prototype.test.bind(/^[\da-z\-._~]$/iu);
    var isPathCharacter = RegExp.prototype.test.bind(/^[A-Za-z0-9\-._~!$&'()*+,;=:@/]$/u);
    var isQueryFragmentCharacter = RegExp.prototype.test.bind(/^[A-Za-z0-9\-._~!$&'()*+,;=:@/?]$/u);
    var isUserinfoCharacter = RegExp.prototype.test.bind(/^[A-Za-z0-9\-._~!$&'()*+,;=:]$/u);
    var BYTE_HEX = new Array(256);
    {
      const HEX_DIGITS = "0123456789ABCDEF";
      for (let i = 0; i < 256; i++) {
        BYTE_HEX[i] = "%" + HEX_DIGITS[i >> 4] + HEX_DIGITS[i & 15];
      }
    }
    function percentEncodeNonAscii(cp) {
      if (cp < 2048) {
        return BYTE_HEX[192 | cp >> 6] + BYTE_HEX[128 | cp & 63];
      }
      if (cp < 65536) {
        return BYTE_HEX[224 | cp >> 12] + BYTE_HEX[128 | cp >> 6 & 63] + BYTE_HEX[128 | cp & 63];
      }
      return BYTE_HEX[240 | cp >> 18] + BYTE_HEX[128 | cp >> 12 & 63] + BYTE_HEX[128 | cp >> 6 & 63] + BYTE_HEX[128 | cp & 63];
    }
    function stringArrayToHexStripped(input) {
      let acc = "";
      let code = 0;
      let i = 0;
      for (i = 0; i < input.length; i++) {
        code = input[i].charCodeAt(0);
        if (code === 48) {
          continue;
        }
        if (!(code >= 48 && code <= 57 || code >= 65 && code <= 70 || code >= 97 && code <= 102)) {
          return "";
        }
        acc += input[i];
        break;
      }
      for (i += 1; i < input.length; i++) {
        code = input[i].charCodeAt(0);
        if (!(code >= 48 && code <= 57 || code >= 65 && code <= 70 || code >= 97 && code <= 102)) {
          return "";
        }
        acc += input[i];
      }
      return acc;
    }
    var isHextet = RegExp.prototype.test.bind(/^[\dA-Fa-f]{1,4}$/);
    var isIPvFuture = RegExp.prototype.test.bind(/^[vV][\dA-Fa-f]+\.[A-Za-z\d\-._~!$&'()*+,;=:]+$/);
    var isZoneCharacter = RegExp.prototype.test.bind(/^[A-Za-z\d\-._~]$/);
    var nonSimpleDomain = RegExp.prototype.test.bind(/[^!"$&'()*+,\-.;=_`a-z{}~]/u);
    function isZoneIdentifier(zone) {
      if (zone.length === 0) return false;
      for (let i = 0; i < zone.length; i++) {
        if (isZoneCharacter(zone[i])) continue;
        if (zone[i] === "%" && i + 2 < zone.length && isHexPair(zone.slice(i + 1, i + 3))) {
          i += 2;
          continue;
        }
        return false;
      }
      return true;
    }
    function compressIPv6ZeroRun(hextets) {
      let bestStart = -1;
      let bestLength = 0;
      let runStart = -1;
      let runLength = 0;
      for (let i = 0; i < hextets.length; i++) {
        if (hextets[i] === "0") {
          if (runStart === -1) runStart = i;
          runLength++;
          if (runLength > bestLength) {
            bestLength = runLength;
            bestStart = runStart;
          }
        } else {
          runStart = -1;
          runLength = 0;
        }
      }
      if (bestLength < 2) return hextets.join(":");
      const head = hextets.slice(0, bestStart).join(":");
      const tail = hextets.slice(bestStart + bestLength).join(":");
      return head + "::" + tail;
    }
    function normalizeIPv6Address(input) {
      const compression = input.indexOf("::");
      if (compression !== -1 && input.indexOf("::", compression + 1) !== -1) return void 0;
      const left = compression === -1 ? input.split(":") : input.slice(0, compression).split(":");
      const right = compression === -1 ? [] : input.slice(compression + 2).split(":");
      if (compression !== -1) {
        if (left.length === 1 && left[0] === "") left.length = 0;
        if (right.length === 1 && right[0] === "") right.length = 0;
      }
      const parts = left.concat(right);
      let hextetCount = 0;
      for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        if (part === "") return void 0;
        if (part.indexOf(".") !== -1) {
          if (i !== parts.length - 1 || compression !== -1 && right.length === 0 || !isIPv4(part)) return void 0;
          hextetCount += 2;
          continue;
        }
        if (!isHextet(part)) return void 0;
        parts[i] = parseInt(part, 16).toString(16);
        hextetCount++;
      }
      if (compression === -1) {
        if (hextetCount !== 8) return void 0;
        return compressIPv6ZeroRun(parts);
      }
      if (hextetCount >= 8) return void 0;
      const expanded = parts.slice(0, left.length);
      for (let i = hextetCount; i < 8; i++) expanded.push("0");
      for (let i = left.length; i < parts.length; i++) expanded.push(parts[i]);
      return compressIPv6ZeroRun(expanded);
    }
    function normalizeIPv6(host) {
      const bracketed = host[0] === "[" && host[host.length - 1] === "]";
      const hasBracket = host[0] === "[" || host[host.length - 1] === "]";
      if (hasBracket && !bracketed) return { host, isIPV6: false, error: true };
      let input = bracketed ? host.slice(1, -1) : host;
      if (bracketed && isIPvFuture(input)) {
        input = input.toLowerCase();
        return { host: `[${input}]`, escapedHost: input, isIPV6: false, isIPVFuture: true };
      }
      if (findToken(input, ":") < 2) {
        return { host, isIPV6: false, error: bracketed };
      }
      let zoneIdentifier = "";
      const zoneSeparator = input.indexOf("%");
      if (zoneSeparator !== -1) {
        const separatorLength = input.slice(zoneSeparator, zoneSeparator + 3).toLowerCase() === "%25" ? 3 : 1;
        zoneIdentifier = input.slice(zoneSeparator + separatorLength);
        if (!isZoneIdentifier(zoneIdentifier)) return { host, isIPV6: false, error: true };
        input = input.slice(0, zoneSeparator);
      }
      const address = normalizeIPv6Address(input);
      if (address === void 0) return { host, isIPV6: false, error: true };
      return {
        host: address + (zoneIdentifier ? "%" + zoneIdentifier : ""),
        escapedHost: address + (zoneIdentifier ? "%25" + zoneIdentifier : ""),
        isIPV6: true
      };
    }
    function findToken(str, token) {
      let ind = 0;
      for (let i = 0; i < str.length; i++) {
        if (str[i] === token) ind++;
      }
      return ind;
    }
    function removeDotSegments(path5) {
      let input = path5;
      const output = [];
      let nextSlash = -1;
      let len = 0;
      while (len = input.length) {
        if (len === 1) {
          if (input === ".") {
            break;
          } else if (input === "/") {
            output.push("/");
            break;
          } else {
            output.push(input);
            break;
          }
        } else if (len === 2) {
          if (input[0] === ".") {
            if (input[1] === ".") {
              break;
            } else if (input[1] === "/") {
              input = input.slice(2);
              continue;
            }
          } else if (input[0] === "/") {
            if (input[1] === "." || input[1] === "/") {
              output.push("/");
              break;
            }
          }
        } else if (len === 3) {
          if (input === "/..") {
            if (output.length !== 0) {
              output.pop();
            }
            output.push("/");
            break;
          }
        }
        if (input[0] === ".") {
          if (input[1] === ".") {
            if (input[2] === "/") {
              input = input.slice(3);
              continue;
            }
          } else if (input[1] === "/") {
            input = input.slice(2);
            continue;
          }
        } else if (input[0] === "/") {
          if (input[1] === ".") {
            if (input[2] === "/") {
              input = input.slice(2);
              continue;
            } else if (input[2] === ".") {
              if (input[3] === "/") {
                input = input.slice(3);
                if (output.length !== 0) {
                  output.pop();
                }
                continue;
              }
            }
          }
        }
        if ((nextSlash = input.indexOf("/", 1)) === -1) {
          output.push(input);
          break;
        } else {
          output.push(input.slice(0, nextSlash));
          input = input.slice(nextSlash);
        }
      }
      return output.join("");
    }
    function removeDotSegmentsRelative(path5) {
      if (path5 === "" || path5[0] === "/") {
        return removeDotSegments(path5);
      }
      const segments = path5.split("/");
      const last = segments.length - 1;
      const output = [];
      let trailingDirectory = false;
      for (let i = 0; i <= last; i++) {
        const segment = segments[i];
        if (segment === "." || segment === "..") {
          if (segment === "..") {
            if (output.length !== 0 && output[output.length - 1] !== "..") {
              output.pop();
            } else {
              output.push("..");
            }
          }
          trailingDirectory = i === last;
        } else {
          output.push(segment);
        }
      }
      if (trailingDirectory && output[output.length - 1] !== "..") {
        output.push("");
      }
      if (output.length === 0 || output[0] === "" || output[0].includes(":")) {
        output.unshift(".");
      }
      return output.join("/");
    }
    var HOST_DELIMS = { "@": "%40", "/": "%2F", "?": "%3F", "#": "%23", ":": "%3A" };
    var HOST_DELIM_RE = /[@/?#:]/g;
    var HOST_DELIM_NO_COLON_RE = /[@/?#]/g;
    function reescapeHostDelimiters(host, isIP) {
      const re = isIP ? HOST_DELIM_NO_COLON_RE : HOST_DELIM_RE;
      re.lastIndex = 0;
      return host.replace(re, (ch) => HOST_DELIMS[ch]);
    }
    function normalizePercentEncoding(input, decodeUnreserved = false) {
      if (input.indexOf("%") === -1) {
        return input;
      }
      let output = "";
      for (let i = 0; i < input.length; i++) {
        if (input[i] === "%" && i + 2 < input.length) {
          const hex = input.slice(i + 1, i + 3);
          if (isHexPair(hex)) {
            const normalizedHex = hex.toUpperCase();
            const decoded = String.fromCharCode(parseInt(normalizedHex, 16));
            if (decodeUnreserved && isUnreserved(decoded)) {
              output += decoded;
            } else {
              output += "%" + normalizedHex;
            }
            i += 2;
            continue;
          }
        }
        output += input[i];
      }
      return output;
    }
    function normalizePathEncoding(input) {
      let output = "";
      for (let i = 0; i < input.length; i++) {
        const ch = input[i];
        if (ch === "%" && i + 2 < input.length) {
          const hex = input.slice(i + 1, i + 3);
          if (isHexPair(hex)) {
            const normalizedHex = hex.toUpperCase();
            const decoded = String.fromCharCode(parseInt(normalizedHex, 16));
            if (decoded !== "." && isUnreserved(decoded)) {
              output += decoded;
            } else {
              output += "%" + normalizedHex;
            }
            i += 2;
            continue;
          }
        }
        if (isPathCharacter(ch)) {
          output += ch;
        } else {
          const code = input.charCodeAt(i);
          if (code < 128) {
            output += isEscapeSafe(code) ? ch : BYTE_HEX[code];
          } else if (code < 55296 || code > 57343) {
            output += percentEncodeNonAscii(code);
          } else if (code <= 56319 && i + 1 < input.length) {
            const low = input.charCodeAt(i + 1);
            if (low >= 56320 && low <= 57343) {
              output += percentEncodeNonAscii(65536 + (code - 55296 << 10) + (low - 56320));
              i++;
            } else {
              output += percentEncodeNonAscii(65533);
            }
          } else {
            output += percentEncodeNonAscii(65533);
          }
        }
      }
      return output;
    }
    function serializePathEncoding(input, pathNoScheme = false) {
      let output = "";
      let firstSegment = pathNoScheme && input[0] !== "/";
      for (let i = 0; i < input.length; i++) {
        const ch = input[i];
        if (ch === "%" && i + 2 < input.length) {
          const hex = input.slice(i + 1, i + 3);
          if (isHexPair(hex)) {
            output += "%" + hex.toUpperCase();
            i += 2;
            continue;
          }
        }
        if (ch === "/") {
          firstSegment = false;
        }
        if (isPathCharacter(ch) && (ch !== ":" || !firstSegment)) {
          output += ch;
        } else {
          const code = input.charCodeAt(i);
          if (code < 128) {
            output += BYTE_HEX[code];
          } else if (code < 55296 || code > 57343) {
            output += percentEncodeNonAscii(code);
          } else if (code <= 56319 && i + 1 < input.length) {
            const low = input.charCodeAt(i + 1);
            if (low >= 56320 && low <= 57343) {
              output += percentEncodeNonAscii(65536 + (code - 55296 << 10) + (low - 56320));
              i++;
            } else {
              output += percentEncodeNonAscii(65533);
            }
          } else {
            output += percentEncodeNonAscii(65533);
          }
        }
      }
      return output;
    }
    function encodeComponent(input, isAllowed) {
      let output = "";
      for (let i = 0; i < input.length; i++) {
        const ch = input[i];
        if (ch === "%" && i + 2 < input.length) {
          const hex = input.slice(i + 1, i + 3);
          if (isHexPair(hex)) {
            output += "%" + hex.toUpperCase();
            i += 2;
            continue;
          }
        }
        if (isAllowed(ch)) {
          output += ch;
        } else {
          const code = input.charCodeAt(i);
          if (code < 128) {
            output += BYTE_HEX[code];
          } else if (code < 55296 || code > 57343) {
            output += percentEncodeNonAscii(code);
          } else if (code <= 56319 && i + 1 < input.length) {
            const low = input.charCodeAt(i + 1);
            if (low >= 56320 && low <= 57343) {
              output += percentEncodeNonAscii(65536 + (code - 55296 << 10) + (low - 56320));
              i++;
            } else {
              output += percentEncodeNonAscii(65533);
            }
          } else {
            output += percentEncodeNonAscii(65533);
          }
        }
      }
      return output;
    }
    function encodeUserinfo(input) {
      return encodeComponent(input, isUserinfoCharacter);
    }
    function encodeQuery(input) {
      return encodeComponent(input, isQueryFragmentCharacter);
    }
    function encodeFragment(input) {
      return encodeComponent(input, isQueryFragmentCharacter);
    }
    function isEscapeSafe(cp) {
      return cp >= 48 && cp <= 57 || cp >= 65 && cp <= 90 || cp >= 97 && cp <= 122 || cp === 42 || cp === 43 || cp === 45 || cp === 46 || cp === 47 || cp === 64 || cp === 95;
    }
    function normalizeQueryFragmentEncoding(input) {
      let output = "";
      for (let i = 0; i < input.length; i++) {
        const ch = input[i];
        if (ch === "%" && i + 2 < input.length) {
          const hex = input.slice(i + 1, i + 3);
          if (isHexPair(hex)) {
            const normalizedHex = hex.toUpperCase();
            const decoded = String.fromCharCode(parseInt(normalizedHex, 16));
            if (isUnreserved(decoded)) {
              output += decoded;
            } else {
              output += "%" + normalizedHex;
            }
            i += 2;
            continue;
          }
        }
        if (isQueryFragmentCharacter(ch)) {
          output += ch;
        } else {
          const code = input.charCodeAt(i);
          if (code < 128) {
            output += isEscapeSafe(code) ? ch : BYTE_HEX[code];
          } else if (code < 55296 || code > 57343) {
            output += percentEncodeNonAscii(code);
          } else if (code <= 56319 && i + 1 < input.length) {
            const low = input.charCodeAt(i + 1);
            if (low >= 56320 && low <= 57343) {
              output += percentEncodeNonAscii(65536 + (code - 55296 << 10) + (low - 56320));
              i++;
            } else {
              output += percentEncodeNonAscii(65533);
            }
          } else {
            output += percentEncodeNonAscii(65533);
          }
        }
      }
      return output;
    }
    function escapePreservingEscapes(input) {
      let output = "";
      for (let i = 0; i < input.length; i++) {
        if (input[i] === "%" && i + 2 < input.length) {
          const hex = input.slice(i + 1, i + 3);
          if (isHexPair(hex)) {
            output += "%" + hex.toUpperCase();
            i += 2;
            continue;
          }
        }
        output += escape(input[i]);
      }
      return output;
    }
    function recomposeAuthority(component) {
      const uriTokens = [];
      if (component.userinfo !== void 0) {
        uriTokens.push(encodeUserinfo(component.userinfo));
        uriTokens.push("@");
      }
      if (component.host !== void 0) {
        let host = component.host;
        if (!isIPv4(host)) {
          let ipV6res = normalizeIPv6(host);
          if (ipV6res.isIPV6 !== true && ipV6res.isIPVFuture !== true) {
            host = normalizePercentEncoding(host, true);
            ipV6res = normalizeIPv6(host);
          }
          if (ipV6res.isIPV6 === true || ipV6res.isIPVFuture === true) {
            host = `[${ipV6res.escapedHost}]`;
          } else {
            host = reescapeHostDelimiters(host, false);
          }
        }
        uriTokens.push(host);
      }
      if (typeof component.port === "number" || typeof component.port === "string") {
        const port = String(component.port);
        if (!isPort(port)) {
          throw new TypeError("URI port is malformed.");
        }
        uriTokens.push(":");
        uriTokens.push(port);
      }
      return uriTokens.length ? uriTokens.join("") : void 0;
    }
    module.exports = {
      nonSimpleDomain,
      recomposeAuthority,
      reescapeHostDelimiters,
      normalizePercentEncoding,
      normalizePathEncoding,
      serializePathEncoding,
      normalizeQueryFragmentEncoding,
      encodeUserinfo,
      encodeQuery,
      encodeFragment,
      escapePreservingEscapes,
      removeDotSegments,
      removeDotSegmentsRelative,
      isIPv4,
      isUUID,
      normalizeIPv6,
      stringArrayToHexStripped
    };
  }
});

// node_modules/fast-uri/lib/schemes.js
var require_schemes = __commonJS({
  "node_modules/fast-uri/lib/schemes.js"(exports, module) {
    "use strict";
    var { isUUID } = require_utils();
    var URN_REG = /^([\da-z][\d\-a-z]{0,31}):((?:[\w!$'()*+,\-./:;=@]|%[\da-f]{2})+)$/iu;
    var supportedSchemeNames = (
      /** @type {const} */
      [
        "http",
        "https",
        "ws",
        "wss",
        "urn",
        "urn:uuid"
      ]
    );
    function isValidSchemeName(name) {
      return supportedSchemeNames.indexOf(
        /** @type {*} */
        name
      ) !== -1;
    }
    function wsIsSecure(wsComponent) {
      if (wsComponent.secure === true) {
        return true;
      } else if (wsComponent.secure === false) {
        return false;
      } else if (wsComponent.scheme) {
        return wsComponent.scheme.length === 3 && (wsComponent.scheme[0] === "w" || wsComponent.scheme[0] === "W") && (wsComponent.scheme[1] === "s" || wsComponent.scheme[1] === "S") && (wsComponent.scheme[2] === "s" || wsComponent.scheme[2] === "S");
      } else {
        return false;
      }
    }
    function httpParse(component) {
      if (!component.host) {
        component.error = component.error || "HTTP URIs must have a host.";
      }
      return component;
    }
    function httpSerialize(component) {
      const secure = String(component.scheme).toLowerCase() === "https";
      if (component.port === (secure ? 443 : 80) || component.port === "") {
        component.port = void 0;
      }
      if (!component.path) {
        component.path = "/";
      }
      return component;
    }
    function wsParse(wsComponent) {
      wsComponent.secure = wsIsSecure(wsComponent);
      wsComponent.resourceName = (wsComponent.path || "/") + (wsComponent.query ? "?" + wsComponent.query : "");
      wsComponent.path = void 0;
      wsComponent.query = void 0;
      return wsComponent;
    }
    function wsSerialize(wsComponent) {
      if (wsComponent.port === (wsIsSecure(wsComponent) ? 443 : 80) || wsComponent.port === "") {
        wsComponent.port = void 0;
      }
      if (typeof wsComponent.secure === "boolean") {
        wsComponent.scheme = wsComponent.secure ? "wss" : "ws";
        wsComponent.secure = void 0;
      }
      if (wsComponent.resourceName) {
        const queryIndex = wsComponent.resourceName.indexOf("?");
        const path5 = queryIndex === -1 ? wsComponent.resourceName : wsComponent.resourceName.slice(0, queryIndex);
        wsComponent.path = path5 && path5 !== "/" ? path5 : void 0;
        wsComponent.query = queryIndex === -1 ? void 0 : wsComponent.resourceName.slice(queryIndex + 1);
        wsComponent.resourceName = void 0;
      }
      wsComponent.fragment = void 0;
      return wsComponent;
    }
    function urnParse(urnComponent, options) {
      if (!urnComponent.path) {
        urnComponent.error = "URN can not be parsed";
        return urnComponent;
      }
      const matches = urnComponent.path.match(URN_REG);
      if (matches && matches[0] === urnComponent.path) {
        const scheme = options.scheme || urnComponent.scheme || "urn";
        urnComponent.nid = matches[1].toLowerCase();
        urnComponent.nss = matches[2];
        const urnScheme = `${scheme}:${options.nid || urnComponent.nid}`;
        const schemeHandler = getSchemeHandler(urnScheme);
        urnComponent.path = void 0;
        if (schemeHandler) {
          urnComponent = schemeHandler.parse(urnComponent, options);
        }
      } else {
        urnComponent.error = urnComponent.error || "URN can not be parsed.";
      }
      return urnComponent;
    }
    function urnSerialize(urnComponent, options) {
      if (urnComponent.nid === void 0) {
        throw new Error("URN without nid cannot be serialized");
      }
      const scheme = options.scheme || urnComponent.scheme || "urn";
      const nid = urnComponent.nid.toLowerCase();
      const urnScheme = `${scheme}:${options.nid || nid}`;
      const schemeHandler = getSchemeHandler(urnScheme);
      if (schemeHandler) {
        urnComponent = schemeHandler.serialize(urnComponent, options);
      }
      const uriComponent = urnComponent;
      const nss = urnComponent.nss;
      uriComponent.path = `${nid || options.nid}:${nss}`;
      options.skipEscape = true;
      return uriComponent;
    }
    function urnuuidParse(urnComponent, options) {
      const uuidComponent = urnComponent;
      uuidComponent.uuid = uuidComponent.nss;
      uuidComponent.nss = void 0;
      if (!options.tolerant && (!uuidComponent.uuid || !isUUID(uuidComponent.uuid))) {
        uuidComponent.error = uuidComponent.error || "UUID is not valid.";
      }
      return uuidComponent;
    }
    function urnuuidSerialize(uuidComponent) {
      const urnComponent = uuidComponent;
      urnComponent.nss = (uuidComponent.uuid || "").toLowerCase();
      return urnComponent;
    }
    var http2 = (
      /** @type {SchemeHandler} */
      {
        scheme: "http",
        domainHost: true,
        parse: httpParse,
        serialize: httpSerialize
      }
    );
    var https = (
      /** @type {SchemeHandler} */
      {
        scheme: "https",
        domainHost: http2.domainHost,
        parse: httpParse,
        serialize: httpSerialize
      }
    );
    var ws = (
      /** @type {SchemeHandler} */
      {
        scheme: "ws",
        domainHost: true,
        parse: wsParse,
        serialize: wsSerialize
      }
    );
    var wss = (
      /** @type {SchemeHandler} */
      {
        scheme: "wss",
        domainHost: ws.domainHost,
        parse: ws.parse,
        serialize: ws.serialize
      }
    );
    var urn = (
      /** @type {SchemeHandler} */
      {
        scheme: "urn",
        parse: urnParse,
        serialize: urnSerialize,
        skipNormalize: true
      }
    );
    var urnuuid = (
      /** @type {SchemeHandler} */
      {
        scheme: "urn:uuid",
        parse: urnuuidParse,
        serialize: urnuuidSerialize,
        skipNormalize: true
      }
    );
    var SCHEMES = (
      /** @type {Record<SchemeName, SchemeHandler>} */
      {
        http: http2,
        https,
        ws,
        wss,
        urn,
        "urn:uuid": urnuuid
      }
    );
    Object.setPrototypeOf(SCHEMES, null);
    function getSchemeHandler(scheme) {
      return scheme && (SCHEMES[
        /** @type {SchemeName} */
        scheme
      ] || SCHEMES[
        /** @type {SchemeName} */
        scheme.toLowerCase()
      ]) || void 0;
    }
    module.exports = {
      wsIsSecure,
      SCHEMES,
      isValidSchemeName,
      getSchemeHandler
    };
  }
});

// node_modules/fast-uri/index.js
var require_fast_uri = __commonJS({
  "node_modules/fast-uri/index.js"(exports, module) {
    "use strict";
    var { normalizeIPv6, removeDotSegments, removeDotSegmentsRelative, recomposeAuthority, normalizePercentEncoding, normalizePathEncoding, serializePathEncoding, normalizeQueryFragmentEncoding, encodeQuery, encodeFragment, reescapeHostDelimiters, isIPv4, nonSimpleDomain } = require_utils();
    var { SCHEMES, getSchemeHandler } = require_schemes();
    var VALID_SCHEME = /^[A-Za-z][A-Za-z0-9+.-]*$/u;
    var MALFORMED_SCHEME_ERROR = "URI scheme is malformed.";
    var MALFORMED_HOST_ERROR = "URI host is malformed.";
    var FORBIDDEN_DOMAIN_HOST_CHARACTER = /[\0-\x20"#/:<>?@[\\\]^`{|}\x7F]/u;
    function validateScheme(scheme) {
      const stringScheme = String(scheme);
      if (!VALID_SCHEME.test(stringScheme)) {
        throw new TypeError(MALFORMED_SCHEME_ERROR);
      }
      return stringScheme;
    }
    function normalize(uri, options) {
      if (typeof uri === "string") {
        uri = /** @type {T} */
        normalizeString(uri, options);
      } else if (typeof uri === "object") {
        uri = /** @type {T} */
        parse2(serialize(uri, options), options);
      }
      return uri;
    }
    function resolve(baseURI, relativeURI, options) {
      const schemelessOptions = options ? Object.assign({ scheme: "null" }, options) : { scheme: "null" };
      const {
        parsed: baseParsed,
        malformedAuthorityOrPort: baseMalformed,
        malformedPercentEncoding: baseMalformedPercentEncoding,
        malformedSchemeSpecific: baseMalformedSchemeSpecific,
        malformedHost: baseMalformedHost,
        malformedScheme: baseMalformedScheme
      } = parseWithStatus(baseURI, schemelessOptions);
      const {
        parsed: relativeParsed,
        malformedAuthorityOrPort: relativeMalformed,
        malformedPercentEncoding: relativeMalformedPercentEncoding,
        malformedSchemeSpecific: relativeMalformedSchemeSpecific,
        malformedHost: relativeMalformedHost,
        malformedScheme: relativeMalformedScheme
      } = parseWithStatus(relativeURI, schemelessOptions);
      if (baseMalformed || relativeMalformed || baseMalformedPercentEncoding || relativeMalformedPercentEncoding || baseMalformedSchemeSpecific || relativeMalformedSchemeSpecific || baseMalformedHost || relativeMalformedHost || baseMalformedScheme || relativeMalformedScheme) {
        throw new Error(baseParsed.error || relativeParsed.error || "URI is malformed.");
      }
      const resolved = resolveComponent(baseParsed, relativeParsed, schemelessOptions, true);
      const resolvedSchemeHandler = getSchemeHandler(options && options.scheme || resolved.scheme);
      const resolvedHost = resolved.host;
      const resolvedHostIsIP = resolvedHost !== void 0 && resolvedHost !== "" && (isIPv4(resolvedHost) || normalizeIPv6(resolvedHost).isIPV6);
      if (hasForbiddenDomainHost(resolved, options || {}, resolvedSchemeHandler, resolvedHostIsIP)) {
        throw new Error(MALFORMED_HOST_ERROR);
      }
      canonicalizeHost(resolved, options || {}, resolvedSchemeHandler, resolvedHostIsIP);
      const encodedASCIIHost = resolvedHost && resolvedHost.indexOf("%") !== -1 && !new RegExp("\\P{ASCII}", "u").test(resolvedHost);
      if (resolved.error && !encodedASCIIHost) {
        throw new Error(resolved.error);
      }
      schemelessOptions.skipEscape = true;
      return serialize(resolved, schemelessOptions);
    }
    function resolveComponent(base, relative, options, skipNormalization) {
      const target = {};
      if (!skipNormalization) {
        base = parse2(serialize(base, options), options);
        relative = parse2(serialize(relative, options), options);
      }
      options = options || {};
      if (!options.tolerant && relative.scheme) {
        target.scheme = relative.scheme;
        target.userinfo = relative.userinfo;
        target.host = relative.host;
        target.port = relative.port;
        target.path = removeDotSegments(relative.path || "");
        target.query = relative.query;
      } else {
        if (relative.userinfo !== void 0 || relative.host !== void 0 || relative.port !== void 0) {
          target.userinfo = relative.userinfo;
          target.host = relative.host;
          target.port = relative.port;
          target.path = removeDotSegments(relative.path || "");
          target.query = relative.query;
        } else {
          if (!relative.path) {
            target.path = base.path;
            if (relative.query !== void 0) {
              target.query = relative.query;
            } else {
              target.query = base.query;
            }
          } else {
            if (relative.path[0] === "/") {
              target.path = removeDotSegments(relative.path);
            } else {
              const baseHasAuthority = base.userinfo !== void 0 || base.host !== void 0 || base.port !== void 0;
              if (baseHasAuthority && !base.path) {
                target.path = "/" + relative.path;
              } else if (!base.path) {
                target.path = relative.path;
              } else {
                target.path = base.path.slice(0, base.path.lastIndexOf("/") + 1) + relative.path;
              }
              target.path = base.scheme === void 0 && !baseHasAuthority && target.path[0] !== "/" ? removeDotSegmentsRelative(target.path) : removeDotSegments(target.path);
            }
            target.query = relative.query;
          }
          target.userinfo = base.userinfo;
          target.host = base.host;
          target.port = base.port;
        }
        target.scheme = base.scheme;
      }
      target.fragment = relative.fragment;
      return target;
    }
    function equal(uriA, uriB, options) {
      const normalizedA = normalizeComparableURI(uriA, options);
      const normalizedB = normalizeComparableURI(uriB, options);
      return normalizedA !== void 0 && normalizedB !== void 0 && normalizedA === normalizedB;
    }
    function serialize(cmpts, opts) {
      const component = {
        host: cmpts.host,
        scheme: cmpts.scheme,
        userinfo: cmpts.userinfo,
        port: cmpts.port,
        path: cmpts.path,
        query: cmpts.query,
        nid: cmpts.nid,
        nss: cmpts.nss,
        uuid: cmpts.uuid,
        fragment: cmpts.fragment,
        reference: cmpts.reference,
        resourceName: cmpts.resourceName,
        secure: cmpts.secure,
        error: ""
      };
      const options = Object.assign({}, opts);
      const uriTokens = [];
      if (component.scheme) {
        component.scheme = validateScheme(component.scheme);
      }
      const schemeHandler = getSchemeHandler(options.scheme || component.scheme);
      if (schemeHandler && schemeHandler.serialize) schemeHandler.serialize(component, options);
      const hasAuthority = component.userinfo !== void 0 || component.host !== void 0 || component.port !== void 0;
      const schemelessReference = (component.scheme === void 0 || options.reference === "suffix") && !hasAuthority;
      const pathNoScheme = !options.skipEscape && schemelessReference;
      if (component.path !== void 0) {
        if (!options.skipEscape) {
          component.path = serializePathEncoding(component.path, pathNoScheme);
        } else {
          component.path = normalizePercentEncoding(component.path);
        }
      }
      if (options.reference !== "suffix" && component.scheme) {
        component.scheme = validateScheme(component.scheme);
        uriTokens.push(component.scheme, ":");
      }
      const authority = recomposeAuthority(component);
      if (authority !== void 0) {
        if (options.reference !== "suffix") {
          uriTokens.push("//");
        }
        uriTokens.push(authority);
        if (component.path && component.path[0] !== "/") {
          uriTokens.push("/");
        }
      }
      if (component.path !== void 0) {
        let s = component.path;
        if (!options.absolutePath && (!schemeHandler || !schemeHandler.absolutePath)) {
          s = schemelessReference && s[0] !== "/" ? removeDotSegmentsRelative(s) : removeDotSegments(s);
        }
        if (schemelessReference) {
          s = serializePathEncoding(s, true);
        }
        if (authority === void 0 && s[0] === "/" && s[1] === "/") {
          s = "/%2F" + s.slice(2);
        }
        uriTokens.push(s);
      }
      if (component.query !== void 0) {
        uriTokens.push("?", encodeQuery(component.query));
      }
      if (component.fragment !== void 0) {
        uriTokens.push("#", encodeFragment(component.fragment));
      }
      return uriTokens.join("");
    }
    var URI_PARSE = /^(?:([^#/:?]+):)?(?:\/\/((?:([^#/?@]*)@)?(\[[^#/?\]]+\]|[^#/:?]*)(?::(\d*))?))?([^#?]*)(?:\?([^#]*))?(?:#((?:.|[\n\r])*))?/u;
    var AUTHORITY_PREFIX = /^(?:[^#/:?]+:)?\/\/([^/?#]*)/;
    var AUTHORITY_INTRODUCER_REGION = /^(?:[^#/:?]+:)?([/\\\t\n\r]*)/;
    function getParseError(parsed, matches) {
      if (matches[2] !== void 0 && parsed.path && parsed.path[0] !== "/") {
        return 'URI path must start with "/" when authority is present.';
      }
      if (typeof parsed.port === "number" && (parsed.port < 0 || parsed.port > 65535)) {
        return "URI port is malformed.";
      }
      return void 0;
    }
    function hasMalformedPercentEncoding(component) {
      if (component === void 0) return false;
      let percent = component.indexOf("%");
      while (percent !== -1) {
        if (percent + 2 >= component.length || !/^[\da-f]{2}$/iu.test(component.slice(percent + 1, percent + 3))) {
          return true;
        }
        percent = component.indexOf("%", percent + 3);
      }
      return false;
    }
    function isIPLiteral(host) {
      return host[0] === "[" && host[host.length - 1] === "]";
    }
    function hasMalformedComponentPercentEncoding(matches) {
      const host = matches[4];
      return hasMalformedPercentEncoding(matches[3]) || host !== void 0 && !isIPLiteral(host) && hasMalformedPercentEncoding(host) || hasMalformedPercentEncoding(matches[6]) || hasMalformedPercentEncoding(matches[7]) || hasMalformedPercentEncoding(matches[8]);
    }
    function canonicalizeHost(parsed, options, schemeHandler, isIP) {
      if (hasForbiddenDomainHost(parsed, options, schemeHandler, isIP)) {
        parsed.error = parsed.error || MALFORMED_HOST_ERROR;
        return true;
      }
      if (!options.unicodeSupport && (!schemeHandler || !schemeHandler.unicodeSupport) && parsed.host && !isIPLiteral(parsed.host) && (options.domainHost || schemeHandler && schemeHandler.domainHost) && isIP === false && nonSimpleDomain(parsed.host)) {
        let url;
        try {
          url = new URL("http://" + parsed.host);
        } catch (e) {
          parsed.error = parsed.error || "Host's domain name can not be converted to ASCII: " + e;
          return true;
        }
        if (!isHostOnlyURL(url)) {
          parsed.error = parsed.error || MALFORMED_HOST_ERROR;
          return true;
        }
        parsed.host = url.hostname;
      }
      return false;
    }
    function hasForbiddenDomainHost(parsed, options, schemeHandler, isIP) {
      return Boolean(
        parsed.host && isIP === false && !isIPLiteral(parsed.host) && (options.domainHost || schemeHandler && schemeHandler.domainHost) && FORBIDDEN_DOMAIN_HOST_CHARACTER.test(parsed.host)
      );
    }
    function isHostOnlyURL(url) {
      return url.username === "" && url.password === "" && url.port === "" && url.pathname === "/" && url.search === "" && url.hash === "" && url.hostname !== "";
    }
    function parseWithStatus(uri, opts) {
      const options = Object.assign({}, opts);
      const parsed = {
        scheme: void 0,
        userinfo: void 0,
        host: "",
        port: void 0,
        path: "",
        query: void 0,
        fragment: void 0
      };
      let malformedAuthorityOrPort = false;
      let malformedPercentEncoding = false;
      let malformedSchemeSpecific = false;
      let malformedHost = false;
      let malformedIPLiteral = false;
      let malformedScheme = false;
      let isIP = false;
      if (options.reference === "suffix") {
        if (options.scheme) {
          uri = options.scheme + ":" + uri;
        } else {
          uri = "//" + uri;
        }
      }
      const authorityMatch = uri.match(AUTHORITY_PREFIX);
      if (authorityMatch !== null && authorityMatch[1].indexOf("\\") !== -1) {
        parsed.error = "URI authority must not contain a literal backslash.";
        malformedAuthorityOrPort = true;
      }
      const introducerMatch = uri.match(AUTHORITY_INTRODUCER_REGION);
      if (introducerMatch !== null) {
        const region = introducerMatch[1];
        const normalizedRegion = region.replace(/[\t\n\r]/g, "");
        if (normalizedRegion.length >= 2) {
          if (normalizedRegion.slice(0, 2) !== "//") {
            parsed.error = parsed.error || "URI authority must not contain a literal backslash.";
            malformedAuthorityOrPort = true;
          } else if (region.length !== normalizedRegion.length) {
            parsed.error = parsed.error || "URI authority introducer must not contain whitespace.";
            malformedAuthorityOrPort = true;
          }
        }
      }
      const matches = uri.match(URI_PARSE);
      if (matches) {
        parsed.scheme = matches[1];
        parsed.userinfo = matches[3];
        parsed.host = matches[4];
        parsed.port = parseInt(matches[5], 10);
        parsed.path = matches[6] || "";
        parsed.query = matches[7];
        parsed.fragment = matches[8];
        if (parsed.scheme !== void 0) {
          if (VALID_SCHEME.test(parsed.scheme)) {
            parsed.scheme = parsed.scheme.toLowerCase();
          } else {
            parsed.error = parsed.error || MALFORMED_SCHEME_ERROR;
            malformedScheme = true;
          }
        }
        malformedPercentEncoding = hasMalformedComponentPercentEncoding(matches);
        if (malformedPercentEncoding) {
          parsed.error = parsed.error || "URI contains malformed percent-encoding.";
        }
        if (isNaN(parsed.port)) {
          parsed.port = matches[5];
        }
        const parseError = getParseError(parsed, matches);
        if (parseError !== void 0) {
          parsed.error = parsed.error || parseError;
          malformedAuthorityOrPort = true;
        }
        if (parsed.host) {
          const ipv4result = isIPv4(parsed.host);
          if (ipv4result === false) {
            const bracketedIPLiteral = isIPLiteral(parsed.host);
            const hasIPLiteralBracket = parsed.host.indexOf("[") !== -1 || parsed.host.indexOf("]") !== -1;
            const ipv6result = normalizeIPv6(parsed.host);
            isIP = ipv6result.isIPV6 || ipv6result.isIPVFuture === true;
            malformedIPLiteral = hasIPLiteralBracket && (!bracketedIPLiteral || ipv6result.error === true);
            parsed.host = isIP ? ipv6result.host : ipv6result.host.toLowerCase();
            if (malformedIPLiteral) {
              parsed.error = parsed.error || MALFORMED_HOST_ERROR;
              malformedAuthorityOrPort = true;
            }
          } else {
            isIP = true;
          }
        }
        if (parsed.scheme === void 0 && parsed.userinfo === void 0 && parsed.host === void 0 && parsed.port === void 0 && parsed.query === void 0 && !parsed.path) {
          parsed.reference = "same-document";
        } else if (parsed.scheme === void 0) {
          parsed.reference = "relative";
        } else if (parsed.fragment === void 0) {
          parsed.reference = "absolute";
        } else {
          parsed.reference = "uri";
        }
        if (options.reference && options.reference !== "suffix" && options.reference !== parsed.reference) {
          parsed.error = parsed.error || "URI is not a " + options.reference + " reference.";
        }
        const schemeHandler = getSchemeHandler(options.scheme || parsed.scheme);
        if (!malformedIPLiteral) {
          malformedHost = canonicalizeHost(parsed, options, schemeHandler, isIP);
        }
        if (uri.indexOf("%") !== -1 && parsed.host !== void 0 && !malformedIPLiteral) {
          let host = isIP ? parsed.host : normalizePercentEncoding(parsed.host, true);
          if (!isIP) {
            host = normalizePercentEncoding(host.toLowerCase());
          }
          parsed.host = isIP || options.scheme !== "null" ? reescapeHostDelimiters(host, isIP) : host;
        }
        if (!schemeHandler || schemeHandler && !schemeHandler.skipNormalize) {
          if (parsed.path) {
            parsed.path = normalizePathEncoding(parsed.path);
          }
          if (parsed.query) {
            parsed.query = normalizeQueryFragmentEncoding(parsed.query);
          }
          if (parsed.fragment) {
            parsed.fragment = normalizeQueryFragmentEncoding(parsed.fragment);
          }
        }
        if (schemeHandler && schemeHandler.parse) {
          schemeHandler.parse(parsed, options);
          if (schemeHandler === SCHEMES.urn && parsed.nid === void 0) {
            malformedSchemeSpecific = true;
          }
        }
      } else {
        parsed.error = parsed.error || "URI can not be parsed.";
      }
      return { parsed, malformedAuthorityOrPort, malformedPercentEncoding, malformedSchemeSpecific, malformedHost, malformedScheme };
    }
    function parse2(uri, opts) {
      return parseWithStatus(uri, opts).parsed;
    }
    function normalizeString(uri, opts) {
      return normalizeStringWithStatus(uri, opts).normalized;
    }
    function normalizeStringWithStatus(uri, opts) {
      const { parsed, malformedAuthorityOrPort, malformedPercentEncoding, malformedSchemeSpecific, malformedHost, malformedScheme } = parseWithStatus(uri, opts);
      return {
        normalized: malformedAuthorityOrPort || malformedPercentEncoding || malformedSchemeSpecific || malformedHost || malformedScheme ? uri : serialize(parsed, opts),
        malformedAuthorityOrPort,
        malformedPercentEncoding,
        malformedSchemeSpecific,
        malformedHost,
        malformedScheme
      };
    }
    function normalizeComparableURI(uri, opts) {
      if (typeof uri !== "string" && typeof uri !== "object") {
        return void 0;
      }
      let value;
      try {
        value = typeof uri === "string" ? uri : serialize(uri, opts);
      } catch {
        return void 0;
      }
      const { normalized, malformedAuthorityOrPort, malformedPercentEncoding, malformedSchemeSpecific, malformedHost, malformedScheme } = normalizeStringWithStatus(value, opts);
      return malformedAuthorityOrPort || malformedPercentEncoding || malformedSchemeSpecific || malformedHost || malformedScheme ? void 0 : normalized;
    }
    var fastUri = {
      SCHEMES,
      normalize,
      resolve,
      resolveComponent,
      equal,
      serialize,
      parse: parse2
    };
    module.exports = fastUri;
    module.exports.default = fastUri;
    module.exports.fastUri = fastUri;
  }
});

// node_modules/ajv/dist/runtime/uri.js
var require_uri = __commonJS({
  "node_modules/ajv/dist/runtime/uri.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var uri = require_fast_uri();
    uri.code = 'require("ajv/dist/runtime/uri").default';
    exports.default = uri;
  }
});

// node_modules/ajv/dist/core.js
var require_core = __commonJS({
  "node_modules/ajv/dist/core.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.CodeGen = exports.Name = exports.nil = exports.stringify = exports.str = exports._ = exports.KeywordCxt = void 0;
    var validate_1 = require_validate();
    Object.defineProperty(exports, "KeywordCxt", { enumerable: true, get: function() {
      return validate_1.KeywordCxt;
    } });
    var codegen_1 = require_codegen();
    Object.defineProperty(exports, "_", { enumerable: true, get: function() {
      return codegen_1._;
    } });
    Object.defineProperty(exports, "str", { enumerable: true, get: function() {
      return codegen_1.str;
    } });
    Object.defineProperty(exports, "stringify", { enumerable: true, get: function() {
      return codegen_1.stringify;
    } });
    Object.defineProperty(exports, "nil", { enumerable: true, get: function() {
      return codegen_1.nil;
    } });
    Object.defineProperty(exports, "Name", { enumerable: true, get: function() {
      return codegen_1.Name;
    } });
    Object.defineProperty(exports, "CodeGen", { enumerable: true, get: function() {
      return codegen_1.CodeGen;
    } });
    var validation_error_1 = require_validation_error();
    var ref_error_1 = require_ref_error();
    var rules_1 = require_rules();
    var compile_1 = require_compile();
    var codegen_2 = require_codegen();
    var resolve_1 = require_resolve();
    var dataType_1 = require_dataType();
    var util_1 = require_util();
    var $dataRefSchema = require_data();
    var uri_1 = require_uri();
    var defaultRegExp = (str, flags) => new RegExp(str, flags);
    defaultRegExp.code = "new RegExp";
    var META_IGNORE_OPTIONS = ["removeAdditional", "useDefaults", "coerceTypes"];
    var EXT_SCOPE_NAMES = /* @__PURE__ */ new Set([
      "validate",
      "serialize",
      "parse",
      "wrapper",
      "root",
      "schema",
      "keyword",
      "pattern",
      "formats",
      "validate$data",
      "func",
      "obj",
      "Error"
    ]);
    var removedOptions = {
      errorDataPath: "",
      format: "`validateFormats: false` can be used instead.",
      nullable: '"nullable" keyword is supported by default.',
      jsonPointers: "Deprecated jsPropertySyntax can be used instead.",
      extendRefs: "Deprecated ignoreKeywordsWithRef can be used instead.",
      missingRefs: "Pass empty schema with $id that should be ignored to ajv.addSchema.",
      processCode: "Use option `code: {process: (code, schemaEnv: object) => string}`",
      sourceCode: "Use option `code: {source: true}`",
      strictDefaults: "It is default now, see option `strict`.",
      strictKeywords: "It is default now, see option `strict`.",
      uniqueItems: '"uniqueItems" keyword is always validated.',
      unknownFormats: "Disable strict mode or pass `true` to `ajv.addFormat` (or `formats` option).",
      cache: "Map is used as cache, schema object as key.",
      serialize: "Map is used as cache, schema object as key.",
      ajvErrors: "It is default now."
    };
    var deprecatedOptions = {
      ignoreKeywordsWithRef: "",
      jsPropertySyntax: "",
      unicode: '"minLength"/"maxLength" account for unicode characters by default.'
    };
    var MAX_EXPRESSION = 200;
    function requiredOptions(o) {
      var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s, _t, _u, _v, _w, _x, _y, _z, _0;
      const s = o.strict;
      const _optz = (_a = o.code) === null || _a === void 0 ? void 0 : _a.optimize;
      const optimize = _optz === true || _optz === void 0 ? 1 : _optz || 0;
      const regExp = (_c = (_b = o.code) === null || _b === void 0 ? void 0 : _b.regExp) !== null && _c !== void 0 ? _c : defaultRegExp;
      const uriResolver = (_d = o.uriResolver) !== null && _d !== void 0 ? _d : uri_1.default;
      return {
        strictSchema: (_f = (_e = o.strictSchema) !== null && _e !== void 0 ? _e : s) !== null && _f !== void 0 ? _f : true,
        strictNumbers: (_h = (_g = o.strictNumbers) !== null && _g !== void 0 ? _g : s) !== null && _h !== void 0 ? _h : true,
        strictTypes: (_k = (_j = o.strictTypes) !== null && _j !== void 0 ? _j : s) !== null && _k !== void 0 ? _k : "log",
        strictTuples: (_m = (_l = o.strictTuples) !== null && _l !== void 0 ? _l : s) !== null && _m !== void 0 ? _m : "log",
        strictRequired: (_p = (_o = o.strictRequired) !== null && _o !== void 0 ? _o : s) !== null && _p !== void 0 ? _p : false,
        code: o.code ? { ...o.code, optimize, regExp } : { optimize, regExp },
        loopRequired: (_q = o.loopRequired) !== null && _q !== void 0 ? _q : MAX_EXPRESSION,
        loopEnum: (_r = o.loopEnum) !== null && _r !== void 0 ? _r : MAX_EXPRESSION,
        meta: (_s = o.meta) !== null && _s !== void 0 ? _s : true,
        messages: (_t = o.messages) !== null && _t !== void 0 ? _t : true,
        inlineRefs: (_u = o.inlineRefs) !== null && _u !== void 0 ? _u : true,
        schemaId: (_v = o.schemaId) !== null && _v !== void 0 ? _v : "$id",
        addUsedSchema: (_w = o.addUsedSchema) !== null && _w !== void 0 ? _w : true,
        validateSchema: (_x = o.validateSchema) !== null && _x !== void 0 ? _x : true,
        validateFormats: (_y = o.validateFormats) !== null && _y !== void 0 ? _y : true,
        unicodeRegExp: (_z = o.unicodeRegExp) !== null && _z !== void 0 ? _z : true,
        int32range: (_0 = o.int32range) !== null && _0 !== void 0 ? _0 : true,
        uriResolver
      };
    }
    var Ajv2 = class {
      constructor(opts = {}) {
        this.schemas = {};
        this.refs = {};
        this.formats = /* @__PURE__ */ Object.create(null);
        this._compilations = /* @__PURE__ */ new Set();
        this._loading = {};
        this._cache = /* @__PURE__ */ new Map();
        opts = this.opts = { ...opts, ...requiredOptions(opts) };
        const { es5, lines } = this.opts.code;
        this.scope = new codegen_2.ValueScope({ scope: {}, prefixes: EXT_SCOPE_NAMES, es5, lines });
        this.logger = getLogger(opts.logger);
        const formatOpt = opts.validateFormats;
        opts.validateFormats = false;
        this.RULES = (0, rules_1.getRules)();
        checkOptions.call(this, removedOptions, opts, "NOT SUPPORTED");
        checkOptions.call(this, deprecatedOptions, opts, "DEPRECATED", "warn");
        this._metaOpts = getMetaSchemaOptions.call(this);
        if (opts.formats)
          addInitialFormats.call(this);
        this._addVocabularies();
        this._addDefaultMetaSchema();
        if (opts.keywords)
          addInitialKeywords.call(this, opts.keywords);
        if (typeof opts.meta == "object")
          this.addMetaSchema(opts.meta);
        addInitialSchemas.call(this);
        opts.validateFormats = formatOpt;
      }
      _addVocabularies() {
        this.addKeyword("$async");
      }
      _addDefaultMetaSchema() {
        const { $data, meta, schemaId } = this.opts;
        let _dataRefSchema = $dataRefSchema;
        if (schemaId === "id") {
          _dataRefSchema = { ...$dataRefSchema };
          _dataRefSchema.id = _dataRefSchema.$id;
          delete _dataRefSchema.$id;
        }
        if (meta && $data)
          this.addMetaSchema(_dataRefSchema, _dataRefSchema[schemaId], false);
      }
      defaultMeta() {
        const { meta, schemaId } = this.opts;
        return this.opts.defaultMeta = typeof meta == "object" ? meta[schemaId] || meta : void 0;
      }
      validate(schemaKeyRef, data) {
        let v;
        if (typeof schemaKeyRef == "string") {
          v = this.getSchema(schemaKeyRef);
          if (!v)
            throw new Error(`no schema with key or ref "${schemaKeyRef}"`);
        } else {
          v = this.compile(schemaKeyRef);
        }
        const valid = v(data);
        if (!("$async" in v))
          this.errors = v.errors;
        return valid;
      }
      compile(schema, _meta) {
        const sch = this._addSchema(schema, _meta);
        return sch.validate || this._compileSchemaEnv(sch);
      }
      compileAsync(schema, meta) {
        if (typeof this.opts.loadSchema != "function") {
          throw new Error("options.loadSchema should be a function");
        }
        const { loadSchema } = this.opts;
        return runCompileAsync.call(this, schema, meta);
        async function runCompileAsync(_schema, _meta) {
          await loadMetaSchema.call(this, _schema.$schema);
          const sch = this._addSchema(_schema, _meta);
          return sch.validate || _compileAsync.call(this, sch);
        }
        async function loadMetaSchema($ref) {
          if ($ref && !this.getSchema($ref)) {
            await runCompileAsync.call(this, { $ref }, true);
          }
        }
        async function _compileAsync(sch) {
          try {
            return this._compileSchemaEnv(sch);
          } catch (e) {
            if (!(e instanceof ref_error_1.default))
              throw e;
            checkLoaded.call(this, e);
            await loadMissingSchema.call(this, e.missingSchema);
            return _compileAsync.call(this, sch);
          }
        }
        function checkLoaded({ missingSchema: ref, missingRef }) {
          if (this.refs[ref]) {
            throw new Error(`AnySchema ${ref} is loaded but ${missingRef} cannot be resolved`);
          }
        }
        async function loadMissingSchema(ref) {
          const _schema = await _loadSchema.call(this, ref);
          if (!this.refs[ref])
            await loadMetaSchema.call(this, _schema.$schema);
          if (!this.refs[ref])
            this.addSchema(_schema, ref, meta);
        }
        async function _loadSchema(ref) {
          const p = this._loading[ref];
          if (p)
            return p;
          try {
            return await (this._loading[ref] = loadSchema(ref));
          } finally {
            delete this._loading[ref];
          }
        }
      }
      // Adds schema to the instance
      addSchema(schema, key, _meta, _validateSchema = this.opts.validateSchema) {
        if (Array.isArray(schema)) {
          for (const sch of schema)
            this.addSchema(sch, void 0, _meta, _validateSchema);
          return this;
        }
        let id;
        if (typeof schema === "object") {
          const { schemaId } = this.opts;
          id = schema[schemaId];
          if (id !== void 0 && typeof id != "string") {
            throw new Error(`schema ${schemaId} must be string`);
          }
        }
        key = (0, resolve_1.normalizeId)(key || id);
        this._checkUnique(key);
        this.schemas[key] = this._addSchema(schema, _meta, key, _validateSchema, true);
        return this;
      }
      // Add schema that will be used to validate other schemas
      // options in META_IGNORE_OPTIONS are alway set to false
      addMetaSchema(schema, key, _validateSchema = this.opts.validateSchema) {
        this.addSchema(schema, key, true, _validateSchema);
        return this;
      }
      //  Validate schema against its meta-schema
      validateSchema(schema, throwOrLogError) {
        if (typeof schema == "boolean")
          return true;
        let $schema;
        $schema = schema.$schema;
        if ($schema !== void 0 && typeof $schema != "string") {
          throw new Error("$schema must be a string");
        }
        $schema = $schema || this.opts.defaultMeta || this.defaultMeta();
        if (!$schema) {
          this.logger.warn("meta-schema not available");
          this.errors = null;
          return true;
        }
        const valid = this.validate($schema, schema);
        if (!valid && throwOrLogError) {
          const message = "schema is invalid: " + this.errorsText();
          if (this.opts.validateSchema === "log")
            this.logger.error(message);
          else
            throw new Error(message);
        }
        return valid;
      }
      // Get compiled schema by `key` or `ref`.
      // (`key` that was passed to `addSchema` or full schema reference - `schema.$id` or resolved id)
      getSchema(keyRef) {
        let sch;
        while (typeof (sch = getSchEnv.call(this, keyRef)) == "string")
          keyRef = sch;
        if (sch === void 0) {
          const { schemaId } = this.opts;
          const root = new compile_1.SchemaEnv({ schema: {}, schemaId });
          sch = compile_1.resolveSchema.call(this, root, keyRef);
          if (!sch)
            return;
          this.refs[keyRef] = sch;
        }
        return sch.validate || this._compileSchemaEnv(sch);
      }
      // Remove cached schema(s).
      // If no parameter is passed all schemas but meta-schemas are removed.
      // If RegExp is passed all schemas with key/id matching pattern but meta-schemas are removed.
      // Even if schema is referenced by other schemas it still can be removed as other schemas have local references.
      removeSchema(schemaKeyRef) {
        if (schemaKeyRef instanceof RegExp) {
          this._removeAllSchemas(this.schemas, schemaKeyRef);
          this._removeAllSchemas(this.refs, schemaKeyRef);
          return this;
        }
        switch (typeof schemaKeyRef) {
          case "undefined":
            this._removeAllSchemas(this.schemas);
            this._removeAllSchemas(this.refs);
            this._cache.clear();
            return this;
          case "string": {
            const sch = getSchEnv.call(this, schemaKeyRef);
            if (typeof sch == "object")
              this._cache.delete(sch.schema);
            delete this.schemas[schemaKeyRef];
            delete this.refs[schemaKeyRef];
            return this;
          }
          case "object": {
            const cacheKey = schemaKeyRef;
            this._cache.delete(cacheKey);
            let id = schemaKeyRef[this.opts.schemaId];
            if (id) {
              id = (0, resolve_1.normalizeId)(id);
              delete this.schemas[id];
              delete this.refs[id];
            }
            return this;
          }
          default:
            throw new Error("ajv.removeSchema: invalid parameter");
        }
      }
      // add "vocabulary" - a collection of keywords
      addVocabulary(definitions) {
        for (const def of definitions)
          this.addKeyword(def);
        return this;
      }
      addKeyword(kwdOrDef, def) {
        let keyword;
        if (typeof kwdOrDef == "string") {
          keyword = kwdOrDef;
          if (typeof def == "object") {
            this.logger.warn("these parameters are deprecated, see docs for addKeyword");
            def.keyword = keyword;
          }
        } else if (typeof kwdOrDef == "object" && def === void 0) {
          def = kwdOrDef;
          keyword = def.keyword;
          if (Array.isArray(keyword) && !keyword.length) {
            throw new Error("addKeywords: keyword must be string or non-empty array");
          }
        } else {
          throw new Error("invalid addKeywords parameters");
        }
        checkKeyword.call(this, keyword, def);
        if (!def) {
          (0, util_1.eachItem)(keyword, (kwd) => addRule.call(this, kwd));
          return this;
        }
        keywordMetaschema.call(this, def);
        const definition = {
          ...def,
          type: (0, dataType_1.getJSONTypes)(def.type),
          schemaType: (0, dataType_1.getJSONTypes)(def.schemaType)
        };
        (0, util_1.eachItem)(keyword, definition.type.length === 0 ? (k) => addRule.call(this, k, definition) : (k) => definition.type.forEach((t) => addRule.call(this, k, definition, t)));
        return this;
      }
      getKeyword(keyword) {
        const rule = this.RULES.all[keyword];
        return typeof rule == "object" ? rule.definition : !!rule;
      }
      // Remove keyword
      removeKeyword(keyword) {
        const { RULES } = this;
        delete RULES.keywords[keyword];
        delete RULES.all[keyword];
        for (const group of RULES.rules) {
          const i = group.rules.findIndex((rule) => rule.keyword === keyword);
          if (i >= 0)
            group.rules.splice(i, 1);
        }
        return this;
      }
      // Add format
      addFormat(name, format) {
        if (typeof format == "string")
          format = new RegExp(format);
        this.formats[name] = format;
        return this;
      }
      errorsText(errors = this.errors, { separator = ", ", dataVar = "data" } = {}) {
        if (!errors || errors.length === 0)
          return "No errors";
        return errors.map((e) => `${dataVar}${e.instancePath} ${e.message}`).reduce((text, msg) => text + separator + msg);
      }
      $dataMetaSchema(metaSchema, keywordsJsonPointers) {
        const rules = this.RULES.all;
        metaSchema = JSON.parse(JSON.stringify(metaSchema));
        for (const jsonPointer of keywordsJsonPointers) {
          const segments = jsonPointer.split("/").slice(1);
          let keywords = metaSchema;
          for (const seg of segments)
            keywords = keywords[seg];
          for (const key in rules) {
            const rule = rules[key];
            if (typeof rule != "object")
              continue;
            const { $data } = rule.definition;
            const schema = keywords[key];
            if ($data && schema)
              keywords[key] = schemaOrData(schema);
          }
        }
        return metaSchema;
      }
      _removeAllSchemas(schemas, regex) {
        for (const keyRef in schemas) {
          const sch = schemas[keyRef];
          if (!regex || regex.test(keyRef)) {
            if (typeof sch == "string") {
              delete schemas[keyRef];
            } else if (sch && !sch.meta) {
              this._cache.delete(sch.schema);
              delete schemas[keyRef];
            }
          }
        }
      }
      _addSchema(schema, meta, baseId, validateSchema = this.opts.validateSchema, addSchema = this.opts.addUsedSchema) {
        let id;
        const { schemaId } = this.opts;
        if (typeof schema == "object") {
          id = schema[schemaId];
        } else {
          if (this.opts.jtd)
            throw new Error("schema must be object");
          else if (typeof schema != "boolean")
            throw new Error("schema must be object or boolean");
        }
        let sch = this._cache.get(schema);
        if (sch !== void 0)
          return sch;
        baseId = (0, resolve_1.normalizeId)(id || baseId);
        const localRefs = resolve_1.getSchemaRefs.call(this, schema, baseId);
        sch = new compile_1.SchemaEnv({ schema, schemaId, meta, baseId, localRefs });
        this._cache.set(sch.schema, sch);
        if (addSchema && !baseId.startsWith("#")) {
          if (baseId)
            this._checkUnique(baseId);
          this.refs[baseId] = sch;
        }
        if (validateSchema)
          this.validateSchema(schema, true);
        return sch;
      }
      _checkUnique(id) {
        if (this.schemas[id] || this.refs[id]) {
          throw new Error(`schema with key or id "${id}" already exists`);
        }
      }
      _compileSchemaEnv(sch) {
        if (sch.meta)
          this._compileMetaSchema(sch);
        else
          compile_1.compileSchema.call(this, sch);
        if (!sch.validate)
          throw new Error("ajv implementation error");
        return sch.validate;
      }
      _compileMetaSchema(sch) {
        const currentOpts = this.opts;
        this.opts = this._metaOpts;
        try {
          compile_1.compileSchema.call(this, sch);
        } finally {
          this.opts = currentOpts;
        }
      }
    };
    Ajv2.ValidationError = validation_error_1.default;
    Ajv2.MissingRefError = ref_error_1.default;
    exports.default = Ajv2;
    function checkOptions(checkOpts, options, msg, log = "error") {
      for (const key in checkOpts) {
        const opt = key;
        if (opt in options)
          this.logger[log](`${msg}: option ${key}. ${checkOpts[opt]}`);
      }
    }
    function getSchEnv(keyRef) {
      keyRef = (0, resolve_1.normalizeId)(keyRef);
      return this.schemas[keyRef] || this.refs[keyRef];
    }
    function addInitialSchemas() {
      const optsSchemas = this.opts.schemas;
      if (!optsSchemas)
        return;
      if (Array.isArray(optsSchemas))
        this.addSchema(optsSchemas);
      else
        for (const key in optsSchemas)
          this.addSchema(optsSchemas[key], key);
    }
    function addInitialFormats() {
      for (const name in this.opts.formats) {
        const format = this.opts.formats[name];
        if (format)
          this.addFormat(name, format);
      }
    }
    function addInitialKeywords(defs) {
      if (Array.isArray(defs)) {
        this.addVocabulary(defs);
        return;
      }
      this.logger.warn("keywords option as map is deprecated, pass array");
      for (const keyword in defs) {
        const def = defs[keyword];
        if (!def.keyword)
          def.keyword = keyword;
        this.addKeyword(def);
      }
    }
    function getMetaSchemaOptions() {
      const metaOpts = { ...this.opts };
      for (const opt of META_IGNORE_OPTIONS)
        delete metaOpts[opt];
      return metaOpts;
    }
    var noLogs = { log() {
    }, warn() {
    }, error() {
    } };
    function getLogger(logger) {
      if (logger === false)
        return noLogs;
      if (logger === void 0)
        return console;
      if (logger.log && logger.warn && logger.error)
        return logger;
      throw new Error("logger must implement log, warn and error methods");
    }
    var KEYWORD_NAME = /^[a-z_$][a-z0-9_$:-]*$/i;
    function checkKeyword(keyword, def) {
      const { RULES } = this;
      (0, util_1.eachItem)(keyword, (kwd) => {
        if (RULES.keywords[kwd])
          throw new Error(`Keyword ${kwd} is already defined`);
        if (!KEYWORD_NAME.test(kwd))
          throw new Error(`Keyword ${kwd} has invalid name`);
      });
      if (!def)
        return;
      if (def.$data && !("code" in def || "validate" in def)) {
        throw new Error('$data keyword must have "code" or "validate" function');
      }
    }
    function addRule(keyword, definition, dataType) {
      var _a;
      const post = definition === null || definition === void 0 ? void 0 : definition.post;
      if (dataType && post)
        throw new Error('keyword with "post" flag cannot have "type"');
      const { RULES } = this;
      let ruleGroup = post ? RULES.post : RULES.rules.find(({ type: t }) => t === dataType);
      if (!ruleGroup) {
        ruleGroup = { type: dataType, rules: [] };
        RULES.rules.push(ruleGroup);
      }
      RULES.keywords[keyword] = true;
      if (!definition)
        return;
      const rule = {
        keyword,
        definition: {
          ...definition,
          type: (0, dataType_1.getJSONTypes)(definition.type),
          schemaType: (0, dataType_1.getJSONTypes)(definition.schemaType)
        }
      };
      if (definition.before)
        addBeforeRule.call(this, ruleGroup, rule, definition.before);
      else
        ruleGroup.rules.push(rule);
      RULES.all[keyword] = rule;
      (_a = definition.implements) === null || _a === void 0 ? void 0 : _a.forEach((kwd) => this.addKeyword(kwd));
    }
    function addBeforeRule(ruleGroup, rule, before) {
      const i = ruleGroup.rules.findIndex((_rule) => _rule.keyword === before);
      if (i >= 0) {
        ruleGroup.rules.splice(i, 0, rule);
      } else {
        ruleGroup.rules.push(rule);
        this.logger.warn(`rule ${before} is not defined`);
      }
    }
    function keywordMetaschema(def) {
      let { metaSchema } = def;
      if (metaSchema === void 0)
        return;
      if (def.$data && this.opts.$data)
        metaSchema = schemaOrData(metaSchema);
      def.validateSchema = this.compile(metaSchema, true);
    }
    var $dataRef = {
      $ref: "https://raw.githubusercontent.com/ajv-validator/ajv/master/lib/refs/data.json#"
    };
    function schemaOrData(schema) {
      return { anyOf: [schema, $dataRef] };
    }
  }
});

// node_modules/ajv/dist/vocabularies/core/id.js
var require_id = __commonJS({
  "node_modules/ajv/dist/vocabularies/core/id.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var def = {
      keyword: "id",
      code() {
        throw new Error('NOT SUPPORTED: keyword "id", use "$id" for schema ID');
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/core/ref.js
var require_ref = __commonJS({
  "node_modules/ajv/dist/vocabularies/core/ref.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.callRef = exports.getValidate = void 0;
    var ref_error_1 = require_ref_error();
    var code_1 = require_code2();
    var codegen_1 = require_codegen();
    var names_1 = require_names();
    var compile_1 = require_compile();
    var util_1 = require_util();
    var def = {
      keyword: "$ref",
      schemaType: "string",
      code(cxt) {
        const { gen, schema: $ref, it } = cxt;
        const { baseId, schemaEnv: env, validateName, opts, self } = it;
        const { root } = env;
        if (($ref === "#" || $ref === "#/") && baseId === root.baseId)
          return callRootRef();
        const schOrEnv = compile_1.resolveRef.call(self, root, baseId, $ref);
        if (schOrEnv === void 0)
          throw new ref_error_1.default(it.opts.uriResolver, baseId, $ref);
        if (schOrEnv instanceof compile_1.SchemaEnv)
          return callValidate(schOrEnv);
        return inlineRefSchema(schOrEnv);
        function callRootRef() {
          if (env === root)
            return callRef(cxt, validateName, env, env.$async);
          const rootName = gen.scopeValue("root", { ref: root });
          return callRef(cxt, (0, codegen_1._)`${rootName}.validate`, root, root.$async);
        }
        function callValidate(sch) {
          const v = getValidate(cxt, sch);
          callRef(cxt, v, sch, sch.$async);
        }
        function inlineRefSchema(sch) {
          const schName = gen.scopeValue("schema", opts.code.source === true ? { ref: sch, code: (0, codegen_1.stringify)(sch) } : { ref: sch });
          const valid = gen.name("valid");
          const schCxt = cxt.subschema({
            schema: sch,
            dataTypes: [],
            schemaPath: codegen_1.nil,
            topSchemaRef: schName,
            errSchemaPath: $ref
          }, valid);
          cxt.mergeEvaluated(schCxt);
          cxt.ok(valid);
        }
      }
    };
    function getValidate(cxt, sch) {
      const { gen } = cxt;
      return sch.validate ? gen.scopeValue("validate", { ref: sch.validate }) : (0, codegen_1._)`${gen.scopeValue("wrapper", { ref: sch })}.validate`;
    }
    exports.getValidate = getValidate;
    function callRef(cxt, v, sch, $async) {
      const { gen, it } = cxt;
      const { allErrors, schemaEnv: env, opts } = it;
      const passCxt = opts.passContext ? names_1.default.this : codegen_1.nil;
      if ($async)
        callAsyncRef();
      else
        callSyncRef();
      function callAsyncRef() {
        if (!env.$async)
          throw new Error("async schema referenced by sync schema");
        const valid = gen.let("valid");
        gen.try(() => {
          gen.code((0, codegen_1._)`await ${(0, code_1.callValidateCode)(cxt, v, passCxt)}`);
          addEvaluatedFrom(v);
          if (!allErrors)
            gen.assign(valid, true);
        }, (e) => {
          gen.if((0, codegen_1._)`!(${e} instanceof ${it.ValidationError})`, () => gen.throw(e));
          addErrorsFrom(e);
          if (!allErrors)
            gen.assign(valid, false);
        });
        cxt.ok(valid);
      }
      function callSyncRef() {
        cxt.result((0, code_1.callValidateCode)(cxt, v, passCxt), () => addEvaluatedFrom(v), () => addErrorsFrom(v));
      }
      function addErrorsFrom(source) {
        const errs = (0, codegen_1._)`${source}.errors`;
        gen.assign(names_1.default.vErrors, (0, codegen_1._)`${names_1.default.vErrors} === null ? ${errs} : ${names_1.default.vErrors}.concat(${errs})`);
        gen.assign(names_1.default.errors, (0, codegen_1._)`${names_1.default.vErrors}.length`);
      }
      function addEvaluatedFrom(source) {
        var _a;
        if (!it.opts.unevaluated)
          return;
        const schEvaluated = (_a = sch === null || sch === void 0 ? void 0 : sch.validate) === null || _a === void 0 ? void 0 : _a.evaluated;
        if (it.props !== true) {
          if (schEvaluated && !schEvaluated.dynamicProps) {
            if (schEvaluated.props !== void 0) {
              it.props = util_1.mergeEvaluated.props(gen, schEvaluated.props, it.props);
            }
          } else {
            const props = gen.var("props", (0, codegen_1._)`${source}.evaluated.props`);
            it.props = util_1.mergeEvaluated.props(gen, props, it.props, codegen_1.Name);
          }
        }
        if (it.items !== true) {
          if (schEvaluated && !schEvaluated.dynamicItems) {
            if (schEvaluated.items !== void 0) {
              it.items = util_1.mergeEvaluated.items(gen, schEvaluated.items, it.items);
            }
          } else {
            const items = gen.var("items", (0, codegen_1._)`${source}.evaluated.items`);
            it.items = util_1.mergeEvaluated.items(gen, items, it.items, codegen_1.Name);
          }
        }
      }
    }
    exports.callRef = callRef;
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/core/index.js
var require_core2 = __commonJS({
  "node_modules/ajv/dist/vocabularies/core/index.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var id_1 = require_id();
    var ref_1 = require_ref();
    var core = [
      "$schema",
      "$id",
      "$defs",
      "$vocabulary",
      { keyword: "$comment" },
      "definitions",
      id_1.default,
      ref_1.default
    ];
    exports.default = core;
  }
});

// node_modules/ajv/dist/vocabularies/validation/limitNumber.js
var require_limitNumber = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/limitNumber.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var ops = codegen_1.operators;
    var KWDs = {
      maximum: { okStr: "<=", ok: ops.LTE, fail: ops.GT },
      minimum: { okStr: ">=", ok: ops.GTE, fail: ops.LT },
      exclusiveMaximum: { okStr: "<", ok: ops.LT, fail: ops.GTE },
      exclusiveMinimum: { okStr: ">", ok: ops.GT, fail: ops.LTE }
    };
    var error = {
      message: ({ keyword, schemaCode }) => (0, codegen_1.str)`must be ${KWDs[keyword].okStr} ${schemaCode}`,
      params: ({ keyword, schemaCode }) => (0, codegen_1._)`{comparison: ${KWDs[keyword].okStr}, limit: ${schemaCode}}`
    };
    var def = {
      keyword: Object.keys(KWDs),
      type: "number",
      schemaType: "number",
      $data: true,
      error,
      code(cxt) {
        const { keyword, data, schemaCode } = cxt;
        cxt.fail$data((0, codegen_1._)`${data} ${KWDs[keyword].fail} ${schemaCode} || isNaN(${data})`);
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/validation/multipleOf.js
var require_multipleOf = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/multipleOf.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var error = {
      message: ({ schemaCode }) => (0, codegen_1.str)`must be multiple of ${schemaCode}`,
      params: ({ schemaCode }) => (0, codegen_1._)`{multipleOf: ${schemaCode}}`
    };
    var def = {
      keyword: "multipleOf",
      type: "number",
      schemaType: "number",
      $data: true,
      error,
      code(cxt) {
        const { gen, data, schemaCode, it } = cxt;
        const prec = it.opts.multipleOfPrecision;
        const res = gen.let("res");
        const invalid = prec ? (0, codegen_1._)`Math.abs(Math.round(${res}) - ${res}) > 1e-${prec}` : (0, codegen_1._)`${res} !== parseInt(${res})`;
        cxt.fail$data((0, codegen_1._)`(${schemaCode} === 0 || (${res} = ${data}/${schemaCode}, ${invalid}))`);
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/runtime/ucs2length.js
var require_ucs2length = __commonJS({
  "node_modules/ajv/dist/runtime/ucs2length.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    function ucs2length(str) {
      const len = str.length;
      let length = 0;
      let pos = 0;
      let value;
      while (pos < len) {
        length++;
        value = str.charCodeAt(pos++);
        if (value >= 55296 && value <= 56319 && pos < len) {
          value = str.charCodeAt(pos);
          if ((value & 64512) === 56320)
            pos++;
        }
      }
      return length;
    }
    exports.default = ucs2length;
    ucs2length.code = 'require("ajv/dist/runtime/ucs2length").default';
  }
});

// node_modules/ajv/dist/vocabularies/validation/limitLength.js
var require_limitLength = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/limitLength.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var ucs2length_1 = require_ucs2length();
    var error = {
      message({ keyword, schemaCode }) {
        const comp = keyword === "maxLength" ? "more" : "fewer";
        return (0, codegen_1.str)`must NOT have ${comp} than ${schemaCode} characters`;
      },
      params: ({ schemaCode }) => (0, codegen_1._)`{limit: ${schemaCode}}`
    };
    var def = {
      keyword: ["maxLength", "minLength"],
      type: "string",
      schemaType: "number",
      $data: true,
      error,
      code(cxt) {
        const { keyword, data, schemaCode, it } = cxt;
        const op = keyword === "maxLength" ? codegen_1.operators.GT : codegen_1.operators.LT;
        const len = it.opts.unicode === false ? (0, codegen_1._)`${data}.length` : (0, codegen_1._)`${(0, util_1.useFunc)(cxt.gen, ucs2length_1.default)}(${data})`;
        cxt.fail$data((0, codegen_1._)`${len} ${op} ${schemaCode}`);
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/validation/pattern.js
var require_pattern = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/pattern.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var code_1 = require_code2();
    var util_1 = require_util();
    var codegen_1 = require_codegen();
    var error = {
      message: ({ schemaCode }) => (0, codegen_1.str)`must match pattern "${schemaCode}"`,
      params: ({ schemaCode }) => (0, codegen_1._)`{pattern: ${schemaCode}}`
    };
    var def = {
      keyword: "pattern",
      type: "string",
      schemaType: "string",
      $data: true,
      error,
      code(cxt) {
        const { gen, data, $data, schema, schemaCode, it } = cxt;
        const u = it.opts.unicodeRegExp ? "u" : "";
        if ($data) {
          const { regExp } = it.opts.code;
          const regExpCode = regExp.code === "new RegExp" ? (0, codegen_1._)`new RegExp` : (0, util_1.useFunc)(gen, regExp);
          const valid = gen.let("valid");
          gen.try(() => gen.assign(valid, (0, codegen_1._)`${regExpCode}(${schemaCode}, ${u}).test(${data})`), () => gen.assign(valid, false));
          cxt.fail$data((0, codegen_1._)`!${valid}`);
        } else {
          const regExp = (0, code_1.usePattern)(cxt, schema);
          cxt.fail$data((0, codegen_1._)`!${regExp}.test(${data})`);
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/validation/limitProperties.js
var require_limitProperties = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/limitProperties.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var error = {
      message({ keyword, schemaCode }) {
        const comp = keyword === "maxProperties" ? "more" : "fewer";
        return (0, codegen_1.str)`must NOT have ${comp} than ${schemaCode} properties`;
      },
      params: ({ schemaCode }) => (0, codegen_1._)`{limit: ${schemaCode}}`
    };
    var def = {
      keyword: ["maxProperties", "minProperties"],
      type: "object",
      schemaType: "number",
      $data: true,
      error,
      code(cxt) {
        const { keyword, data, schemaCode } = cxt;
        const op = keyword === "maxProperties" ? codegen_1.operators.GT : codegen_1.operators.LT;
        cxt.fail$data((0, codegen_1._)`Object.keys(${data}).length ${op} ${schemaCode}`);
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/validation/required.js
var require_required = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/required.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var code_1 = require_code2();
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var error = {
      message: ({ params: { missingProperty } }) => (0, codegen_1.str)`must have required property '${missingProperty}'`,
      params: ({ params: { missingProperty } }) => (0, codegen_1._)`{missingProperty: ${missingProperty}}`
    };
    var def = {
      keyword: "required",
      type: "object",
      schemaType: "array",
      $data: true,
      error,
      code(cxt) {
        const { gen, schema, schemaCode, data, $data, it } = cxt;
        const { opts } = it;
        if (!$data && schema.length === 0)
          return;
        const useLoop = schema.length >= opts.loopRequired;
        if (it.allErrors)
          allErrorsMode();
        else
          exitOnErrorMode();
        if (opts.strictRequired) {
          const props = cxt.parentSchema.properties;
          const { definedProperties } = cxt.it;
          for (const requiredKey of schema) {
            if ((props === null || props === void 0 ? void 0 : props[requiredKey]) === void 0 && !definedProperties.has(requiredKey)) {
              const schemaPath = it.schemaEnv.baseId + it.errSchemaPath;
              const msg = `required property "${requiredKey}" is not defined at "${schemaPath}" (strictRequired)`;
              (0, util_1.checkStrictMode)(it, msg, it.opts.strictRequired);
            }
          }
        }
        function allErrorsMode() {
          if (useLoop || $data) {
            cxt.block$data(codegen_1.nil, loopAllRequired);
          } else {
            for (const prop of schema) {
              (0, code_1.checkReportMissingProp)(cxt, prop);
            }
          }
        }
        function exitOnErrorMode() {
          const missing = gen.let("missing");
          if (useLoop || $data) {
            const valid = gen.let("valid", true);
            cxt.block$data(valid, () => loopUntilMissing(missing, valid));
            cxt.ok(valid);
          } else {
            gen.if((0, code_1.checkMissingProp)(cxt, schema, missing));
            (0, code_1.reportMissingProp)(cxt, missing);
            gen.else();
          }
        }
        function loopAllRequired() {
          gen.forOf("prop", schemaCode, (prop) => {
            cxt.setParams({ missingProperty: prop });
            gen.if((0, code_1.noPropertyInData)(gen, data, prop, opts.ownProperties), () => cxt.error());
          });
        }
        function loopUntilMissing(missing, valid) {
          cxt.setParams({ missingProperty: missing });
          gen.forOf(missing, schemaCode, () => {
            gen.assign(valid, (0, code_1.propertyInData)(gen, data, missing, opts.ownProperties));
            gen.if((0, codegen_1.not)(valid), () => {
              cxt.error();
              gen.break();
            });
          }, codegen_1.nil);
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/validation/limitItems.js
var require_limitItems = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/limitItems.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var error = {
      message({ keyword, schemaCode }) {
        const comp = keyword === "maxItems" ? "more" : "fewer";
        return (0, codegen_1.str)`must NOT have ${comp} than ${schemaCode} items`;
      },
      params: ({ schemaCode }) => (0, codegen_1._)`{limit: ${schemaCode}}`
    };
    var def = {
      keyword: ["maxItems", "minItems"],
      type: "array",
      schemaType: "number",
      $data: true,
      error,
      code(cxt) {
        const { keyword, data, schemaCode } = cxt;
        const op = keyword === "maxItems" ? codegen_1.operators.GT : codegen_1.operators.LT;
        cxt.fail$data((0, codegen_1._)`${data}.length ${op} ${schemaCode}`);
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/runtime/equal.js
var require_equal = __commonJS({
  "node_modules/ajv/dist/runtime/equal.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var equal = require_fast_deep_equal();
    equal.code = 'require("ajv/dist/runtime/equal").default';
    exports.default = equal;
  }
});

// node_modules/ajv/dist/vocabularies/validation/uniqueItems.js
var require_uniqueItems = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/uniqueItems.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var dataType_1 = require_dataType();
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var equal_1 = require_equal();
    var error = {
      message: ({ params: { i, j } }) => (0, codegen_1.str)`must NOT have duplicate items (items ## ${j} and ${i} are identical)`,
      params: ({ params: { i, j } }) => (0, codegen_1._)`{i: ${i}, j: ${j}}`
    };
    var def = {
      keyword: "uniqueItems",
      type: "array",
      schemaType: "boolean",
      $data: true,
      error,
      code(cxt) {
        const { gen, data, $data, schema, parentSchema, schemaCode, it } = cxt;
        if (!$data && !schema)
          return;
        const valid = gen.let("valid");
        const itemTypes = parentSchema.items ? (0, dataType_1.getSchemaTypes)(parentSchema.items) : [];
        cxt.block$data(valid, validateUniqueItems, (0, codegen_1._)`${schemaCode} === false`);
        cxt.ok(valid);
        function validateUniqueItems() {
          const i = gen.let("i", (0, codegen_1._)`${data}.length`);
          const j = gen.let("j");
          cxt.setParams({ i, j });
          gen.assign(valid, true);
          gen.if((0, codegen_1._)`${i} > 1`, () => (canOptimize() ? loopN : loopN2)(i, j));
        }
        function canOptimize() {
          return itemTypes.length > 0 && !itemTypes.some((t) => t === "object" || t === "array");
        }
        function loopN(i, j) {
          const item = gen.name("item");
          const wrongType = (0, dataType_1.checkDataTypes)(itemTypes, item, it.opts.strictNumbers, dataType_1.DataType.Wrong);
          const indices = gen.const("indices", (0, codegen_1._)`{}`);
          gen.for((0, codegen_1._)`;${i}--;`, () => {
            gen.let(item, (0, codegen_1._)`${data}[${i}]`);
            gen.if(wrongType, (0, codegen_1._)`continue`);
            if (itemTypes.length > 1)
              gen.if((0, codegen_1._)`typeof ${item} == "string"`, (0, codegen_1._)`${item} += "_"`);
            gen.if((0, codegen_1._)`typeof ${indices}[${item}] == "number"`, () => {
              gen.assign(j, (0, codegen_1._)`${indices}[${item}]`);
              cxt.error();
              gen.assign(valid, false).break();
            }).code((0, codegen_1._)`${indices}[${item}] = ${i}`);
          });
        }
        function loopN2(i, j) {
          const eql = (0, util_1.useFunc)(gen, equal_1.default);
          const outer = gen.name("outer");
          gen.label(outer).for((0, codegen_1._)`;${i}--;`, () => gen.for((0, codegen_1._)`${j} = ${i}; ${j}--;`, () => gen.if((0, codegen_1._)`${eql}(${data}[${i}], ${data}[${j}])`, () => {
            cxt.error();
            gen.assign(valid, false).break(outer);
          })));
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/validation/const.js
var require_const = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/const.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var equal_1 = require_equal();
    var error = {
      message: "must be equal to constant",
      params: ({ schemaCode }) => (0, codegen_1._)`{allowedValue: ${schemaCode}}`
    };
    var def = {
      keyword: "const",
      $data: true,
      error,
      code(cxt) {
        const { gen, data, $data, schemaCode, schema } = cxt;
        if ($data || schema && typeof schema == "object") {
          cxt.fail$data((0, codegen_1._)`!${(0, util_1.useFunc)(gen, equal_1.default)}(${data}, ${schemaCode})`);
        } else {
          cxt.fail((0, codegen_1._)`${schema} !== ${data}`);
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/validation/enum.js
var require_enum = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/enum.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var equal_1 = require_equal();
    var error = {
      message: "must be equal to one of the allowed values",
      params: ({ schemaCode }) => (0, codegen_1._)`{allowedValues: ${schemaCode}}`
    };
    var def = {
      keyword: "enum",
      schemaType: "array",
      $data: true,
      error,
      code(cxt) {
        const { gen, data, $data, schema, schemaCode, it } = cxt;
        if (!$data && schema.length === 0)
          throw new Error("enum must have non-empty array");
        const useLoop = schema.length >= it.opts.loopEnum;
        let eql;
        const getEql = () => eql !== null && eql !== void 0 ? eql : eql = (0, util_1.useFunc)(gen, equal_1.default);
        let valid;
        if (useLoop || $data) {
          valid = gen.let("valid");
          cxt.block$data(valid, loopEnum);
        } else {
          if (!Array.isArray(schema))
            throw new Error("ajv implementation error");
          const vSchema = gen.const("vSchema", schemaCode);
          valid = (0, codegen_1.or)(...schema.map((_x, i) => equalCode(vSchema, i)));
        }
        cxt.pass(valid);
        function loopEnum() {
          gen.assign(valid, false);
          gen.forOf("v", schemaCode, (v) => gen.if((0, codegen_1._)`${getEql()}(${data}, ${v})`, () => gen.assign(valid, true).break()));
        }
        function equalCode(vSchema, i) {
          const sch = schema[i];
          return typeof sch === "object" && sch !== null ? (0, codegen_1._)`${getEql()}(${data}, ${vSchema}[${i}])` : (0, codegen_1._)`${data} === ${sch}`;
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/validation/index.js
var require_validation = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/index.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var limitNumber_1 = require_limitNumber();
    var multipleOf_1 = require_multipleOf();
    var limitLength_1 = require_limitLength();
    var pattern_1 = require_pattern();
    var limitProperties_1 = require_limitProperties();
    var required_1 = require_required();
    var limitItems_1 = require_limitItems();
    var uniqueItems_1 = require_uniqueItems();
    var const_1 = require_const();
    var enum_1 = require_enum();
    var validation = [
      // number
      limitNumber_1.default,
      multipleOf_1.default,
      // string
      limitLength_1.default,
      pattern_1.default,
      // object
      limitProperties_1.default,
      required_1.default,
      // array
      limitItems_1.default,
      uniqueItems_1.default,
      // any
      { keyword: "type", schemaType: ["string", "array"] },
      { keyword: "nullable", schemaType: "boolean" },
      const_1.default,
      enum_1.default
    ];
    exports.default = validation;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/additionalItems.js
var require_additionalItems = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/additionalItems.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.validateAdditionalItems = void 0;
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var error = {
      message: ({ params: { len } }) => (0, codegen_1.str)`must NOT have more than ${len} items`,
      params: ({ params: { len } }) => (0, codegen_1._)`{limit: ${len}}`
    };
    var def = {
      keyword: "additionalItems",
      type: "array",
      schemaType: ["boolean", "object"],
      before: "uniqueItems",
      error,
      code(cxt) {
        const { parentSchema, it } = cxt;
        const { items } = parentSchema;
        if (!Array.isArray(items)) {
          (0, util_1.checkStrictMode)(it, '"additionalItems" is ignored when "items" is not an array of schemas');
          return;
        }
        validateAdditionalItems(cxt, items);
      }
    };
    function validateAdditionalItems(cxt, items) {
      const { gen, schema, data, keyword, it } = cxt;
      it.items = true;
      const len = gen.const("len", (0, codegen_1._)`${data}.length`);
      if (schema === false) {
        cxt.setParams({ len: items.length });
        cxt.pass((0, codegen_1._)`${len} <= ${items.length}`);
      } else if (typeof schema == "object" && !(0, util_1.alwaysValidSchema)(it, schema)) {
        const valid = gen.var("valid", (0, codegen_1._)`${len} <= ${items.length}`);
        gen.if((0, codegen_1.not)(valid), () => validateItems(valid));
        cxt.ok(valid);
      }
      function validateItems(valid) {
        gen.forRange("i", items.length, len, (i) => {
          cxt.subschema({ keyword, dataProp: i, dataPropType: util_1.Type.Num }, valid);
          if (!it.allErrors)
            gen.if((0, codegen_1.not)(valid), () => gen.break());
        });
      }
    }
    exports.validateAdditionalItems = validateAdditionalItems;
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/items.js
var require_items = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/items.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.validateTuple = void 0;
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var code_1 = require_code2();
    var def = {
      keyword: "items",
      type: "array",
      schemaType: ["object", "array", "boolean"],
      before: "uniqueItems",
      code(cxt) {
        const { schema, it } = cxt;
        if (Array.isArray(schema))
          return validateTuple(cxt, "additionalItems", schema);
        it.items = true;
        if ((0, util_1.alwaysValidSchema)(it, schema))
          return;
        cxt.ok((0, code_1.validateArray)(cxt));
      }
    };
    function validateTuple(cxt, extraItems, schArr = cxt.schema) {
      const { gen, parentSchema, data, keyword, it } = cxt;
      checkStrictTuple(parentSchema);
      if (it.opts.unevaluated && schArr.length && it.items !== true) {
        it.items = util_1.mergeEvaluated.items(gen, schArr.length, it.items);
      }
      const valid = gen.name("valid");
      const len = gen.const("len", (0, codegen_1._)`${data}.length`);
      schArr.forEach((sch, i) => {
        if ((0, util_1.alwaysValidSchema)(it, sch))
          return;
        gen.if((0, codegen_1._)`${len} > ${i}`, () => cxt.subschema({
          keyword,
          schemaProp: i,
          dataProp: i
        }, valid));
        cxt.ok(valid);
      });
      function checkStrictTuple(sch) {
        const { opts, errSchemaPath } = it;
        const l = schArr.length;
        const fullTuple = l === sch.minItems && (l === sch.maxItems || sch[extraItems] === false);
        if (opts.strictTuples && !fullTuple) {
          const msg = `"${keyword}" is ${l}-tuple, but minItems or maxItems/${extraItems} are not specified or different at path "${errSchemaPath}"`;
          (0, util_1.checkStrictMode)(it, msg, opts.strictTuples);
        }
      }
    }
    exports.validateTuple = validateTuple;
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/prefixItems.js
var require_prefixItems = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/prefixItems.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var items_1 = require_items();
    var def = {
      keyword: "prefixItems",
      type: "array",
      schemaType: ["array"],
      before: "uniqueItems",
      code: (cxt) => (0, items_1.validateTuple)(cxt, "items")
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/items2020.js
var require_items2020 = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/items2020.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var code_1 = require_code2();
    var additionalItems_1 = require_additionalItems();
    var error = {
      message: ({ params: { len } }) => (0, codegen_1.str)`must NOT have more than ${len} items`,
      params: ({ params: { len } }) => (0, codegen_1._)`{limit: ${len}}`
    };
    var def = {
      keyword: "items",
      type: "array",
      schemaType: ["object", "boolean"],
      before: "uniqueItems",
      error,
      code(cxt) {
        const { schema, parentSchema, it } = cxt;
        const { prefixItems } = parentSchema;
        it.items = true;
        if ((0, util_1.alwaysValidSchema)(it, schema))
          return;
        if (prefixItems)
          (0, additionalItems_1.validateAdditionalItems)(cxt, prefixItems);
        else
          cxt.ok((0, code_1.validateArray)(cxt));
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/contains.js
var require_contains = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/contains.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var error = {
      message: ({ params: { min, max } }) => max === void 0 ? (0, codegen_1.str)`must contain at least ${min} valid item(s)` : (0, codegen_1.str)`must contain at least ${min} and no more than ${max} valid item(s)`,
      params: ({ params: { min, max } }) => max === void 0 ? (0, codegen_1._)`{minContains: ${min}}` : (0, codegen_1._)`{minContains: ${min}, maxContains: ${max}}`
    };
    var def = {
      keyword: "contains",
      type: "array",
      schemaType: ["object", "boolean"],
      before: "uniqueItems",
      trackErrors: true,
      error,
      code(cxt) {
        const { gen, schema, parentSchema, data, it } = cxt;
        let min;
        let max;
        const { minContains, maxContains } = parentSchema;
        if (it.opts.next) {
          min = minContains === void 0 ? 1 : minContains;
          max = maxContains;
        } else {
          min = 1;
        }
        const len = gen.const("len", (0, codegen_1._)`${data}.length`);
        cxt.setParams({ min, max });
        if (max === void 0 && min === 0) {
          (0, util_1.checkStrictMode)(it, `"minContains" == 0 without "maxContains": "contains" keyword ignored`);
          return;
        }
        if (max !== void 0 && min > max) {
          (0, util_1.checkStrictMode)(it, `"minContains" > "maxContains" is always invalid`);
          cxt.fail();
          return;
        }
        if ((0, util_1.alwaysValidSchema)(it, schema)) {
          let cond = (0, codegen_1._)`${len} >= ${min}`;
          if (max !== void 0)
            cond = (0, codegen_1._)`${cond} && ${len} <= ${max}`;
          cxt.pass(cond);
          return;
        }
        it.items = true;
        const valid = gen.name("valid");
        if (max === void 0 && min === 1) {
          validateItems(valid, () => gen.if(valid, () => gen.break()));
        } else if (min === 0) {
          gen.let(valid, true);
          if (max !== void 0)
            gen.if((0, codegen_1._)`${data}.length > 0`, validateItemsWithCount);
        } else {
          gen.let(valid, false);
          validateItemsWithCount();
        }
        cxt.result(valid, () => cxt.reset());
        function validateItemsWithCount() {
          const schValid = gen.name("_valid");
          const count2 = gen.let("count", 0);
          validateItems(schValid, () => gen.if(schValid, () => checkLimits(count2)));
        }
        function validateItems(_valid, block) {
          gen.forRange("i", 0, len, (i) => {
            cxt.subschema({
              keyword: "contains",
              dataProp: i,
              dataPropType: util_1.Type.Num,
              compositeRule: true
            }, _valid);
            block();
          });
        }
        function checkLimits(count2) {
          gen.code((0, codegen_1._)`${count2}++`);
          if (max === void 0) {
            gen.if((0, codegen_1._)`${count2} >= ${min}`, () => gen.assign(valid, true).break());
          } else {
            gen.if((0, codegen_1._)`${count2} > ${max}`, () => gen.assign(valid, false).break());
            if (min === 1)
              gen.assign(valid, true);
            else
              gen.if((0, codegen_1._)`${count2} >= ${min}`, () => gen.assign(valid, true));
          }
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/dependencies.js
var require_dependencies = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/dependencies.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.validateSchemaDeps = exports.validatePropertyDeps = exports.error = void 0;
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var code_1 = require_code2();
    exports.error = {
      message: ({ params: { property, depsCount, deps } }) => {
        const property_ies = depsCount === 1 ? "property" : "properties";
        return (0, codegen_1.str)`must have ${property_ies} ${deps} when property ${property} is present`;
      },
      params: ({ params: { property, depsCount, deps, missingProperty } }) => (0, codegen_1._)`{property: ${property},
    missingProperty: ${missingProperty},
    depsCount: ${depsCount},
    deps: ${deps}}`
      // TODO change to reference
    };
    var def = {
      keyword: "dependencies",
      type: "object",
      schemaType: "object",
      error: exports.error,
      code(cxt) {
        const [propDeps, schDeps] = splitDependencies(cxt);
        validatePropertyDeps(cxt, propDeps);
        validateSchemaDeps(cxt, schDeps);
      }
    };
    function splitDependencies({ schema }) {
      const propertyDeps = {};
      const schemaDeps = {};
      for (const key in schema) {
        if (key === "__proto__")
          continue;
        const deps = Array.isArray(schema[key]) ? propertyDeps : schemaDeps;
        deps[key] = schema[key];
      }
      return [propertyDeps, schemaDeps];
    }
    function validatePropertyDeps(cxt, propertyDeps = cxt.schema) {
      const { gen, data, it } = cxt;
      if (Object.keys(propertyDeps).length === 0)
        return;
      const missing = gen.let("missing");
      for (const prop in propertyDeps) {
        const deps = propertyDeps[prop];
        if (deps.length === 0)
          continue;
        const hasProperty = (0, code_1.propertyInData)(gen, data, prop, it.opts.ownProperties);
        cxt.setParams({
          property: prop,
          depsCount: deps.length,
          deps: deps.join(", ")
        });
        if (it.allErrors) {
          gen.if(hasProperty, () => {
            for (const depProp of deps) {
              (0, code_1.checkReportMissingProp)(cxt, depProp);
            }
          });
        } else {
          gen.if((0, codegen_1._)`${hasProperty} && (${(0, code_1.checkMissingProp)(cxt, deps, missing)})`);
          (0, code_1.reportMissingProp)(cxt, missing);
          gen.else();
        }
      }
    }
    exports.validatePropertyDeps = validatePropertyDeps;
    function validateSchemaDeps(cxt, schemaDeps = cxt.schema) {
      const { gen, data, keyword, it } = cxt;
      const valid = gen.name("valid");
      for (const prop in schemaDeps) {
        if ((0, util_1.alwaysValidSchema)(it, schemaDeps[prop]))
          continue;
        gen.if(
          (0, code_1.propertyInData)(gen, data, prop, it.opts.ownProperties),
          () => {
            const schCxt = cxt.subschema({ keyword, schemaProp: prop }, valid);
            cxt.mergeValidEvaluated(schCxt, valid);
          },
          () => gen.var(valid, true)
          // TODO var
        );
        cxt.ok(valid);
      }
    }
    exports.validateSchemaDeps = validateSchemaDeps;
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/propertyNames.js
var require_propertyNames = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/propertyNames.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var error = {
      message: "property name must be valid",
      params: ({ params }) => (0, codegen_1._)`{propertyName: ${params.propertyName}}`
    };
    var def = {
      keyword: "propertyNames",
      type: "object",
      schemaType: ["object", "boolean"],
      error,
      code(cxt) {
        const { gen, schema, data, it } = cxt;
        if ((0, util_1.alwaysValidSchema)(it, schema))
          return;
        const valid = gen.name("valid");
        gen.forIn("key", data, (key) => {
          cxt.setParams({ propertyName: key });
          cxt.subschema({
            keyword: "propertyNames",
            data: key,
            dataTypes: ["string"],
            propertyName: key,
            compositeRule: true
          }, valid);
          gen.if((0, codegen_1.not)(valid), () => {
            cxt.error(true);
            if (!it.allErrors)
              gen.break();
          });
        });
        cxt.ok(valid);
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/additionalProperties.js
var require_additionalProperties = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/additionalProperties.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var code_1 = require_code2();
    var codegen_1 = require_codegen();
    var names_1 = require_names();
    var util_1 = require_util();
    var error = {
      message: "must NOT have additional properties",
      params: ({ params }) => (0, codegen_1._)`{additionalProperty: ${params.additionalProperty}}`
    };
    var def = {
      keyword: "additionalProperties",
      type: ["object"],
      schemaType: ["boolean", "object"],
      allowUndefined: true,
      trackErrors: true,
      error,
      code(cxt) {
        const { gen, schema, parentSchema, data, errsCount, it } = cxt;
        if (!errsCount)
          throw new Error("ajv implementation error");
        const { allErrors, opts } = it;
        it.props = true;
        if (opts.removeAdditional !== "all" && (0, util_1.alwaysValidSchema)(it, schema))
          return;
        const props = (0, code_1.allSchemaProperties)(parentSchema.properties);
        const patProps = (0, code_1.allSchemaProperties)(parentSchema.patternProperties);
        checkAdditionalProperties();
        cxt.ok((0, codegen_1._)`${errsCount} === ${names_1.default.errors}`);
        function checkAdditionalProperties() {
          gen.forIn("key", data, (key) => {
            if (!props.length && !patProps.length)
              additionalPropertyCode(key);
            else
              gen.if(isAdditional(key), () => additionalPropertyCode(key));
          });
        }
        function isAdditional(key) {
          let definedProp;
          if (props.length > 8) {
            const propsSchema = (0, util_1.schemaRefOrVal)(it, parentSchema.properties, "properties");
            definedProp = (0, code_1.isOwnProperty)(gen, propsSchema, key);
          } else if (props.length) {
            definedProp = (0, codegen_1.or)(...props.map((p) => (0, codegen_1._)`${key} === ${p}`));
          } else {
            definedProp = codegen_1.nil;
          }
          if (patProps.length) {
            definedProp = (0, codegen_1.or)(definedProp, ...patProps.map((p) => (0, codegen_1._)`${(0, code_1.usePattern)(cxt, p)}.test(${key})`));
          }
          return (0, codegen_1.not)(definedProp);
        }
        function deleteAdditional(key) {
          gen.code((0, codegen_1._)`delete ${data}[${key}]`);
        }
        function additionalPropertyCode(key) {
          if (opts.removeAdditional === "all" || opts.removeAdditional && schema === false) {
            deleteAdditional(key);
            return;
          }
          if (schema === false) {
            cxt.setParams({ additionalProperty: key });
            cxt.error();
            if (!allErrors)
              gen.break();
            return;
          }
          if (typeof schema == "object" && !(0, util_1.alwaysValidSchema)(it, schema)) {
            const valid = gen.name("valid");
            if (opts.removeAdditional === "failing") {
              applyAdditionalSchema(key, valid, false);
              gen.if((0, codegen_1.not)(valid), () => {
                cxt.reset();
                deleteAdditional(key);
              });
            } else {
              applyAdditionalSchema(key, valid);
              if (!allErrors)
                gen.if((0, codegen_1.not)(valid), () => gen.break());
            }
          }
        }
        function applyAdditionalSchema(key, valid, errors) {
          const subschema = {
            keyword: "additionalProperties",
            dataProp: key,
            dataPropType: util_1.Type.Str
          };
          if (errors === false) {
            Object.assign(subschema, {
              compositeRule: true,
              createErrors: false,
              allErrors: false
            });
          }
          cxt.subschema(subschema, valid);
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/properties.js
var require_properties = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/properties.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var validate_1 = require_validate();
    var code_1 = require_code2();
    var util_1 = require_util();
    var additionalProperties_1 = require_additionalProperties();
    var def = {
      keyword: "properties",
      type: "object",
      schemaType: "object",
      code(cxt) {
        const { gen, schema, parentSchema, data, it } = cxt;
        if (it.opts.removeAdditional === "all" && parentSchema.additionalProperties === void 0) {
          additionalProperties_1.default.code(new validate_1.KeywordCxt(it, additionalProperties_1.default, "additionalProperties"));
        }
        const allProps = (0, code_1.allSchemaProperties)(schema);
        for (const prop of allProps) {
          it.definedProperties.add(prop);
        }
        if (it.opts.unevaluated && allProps.length && it.props !== true) {
          it.props = util_1.mergeEvaluated.props(gen, (0, util_1.toHash)(allProps), it.props);
        }
        const properties = allProps.filter((p) => !(0, util_1.alwaysValidSchema)(it, schema[p]));
        if (properties.length === 0)
          return;
        const valid = gen.name("valid");
        for (const prop of properties) {
          if (hasDefault(prop)) {
            applyPropertySchema(prop);
          } else {
            gen.if((0, code_1.propertyInData)(gen, data, prop, it.opts.ownProperties));
            applyPropertySchema(prop);
            if (!it.allErrors)
              gen.else().var(valid, true);
            gen.endIf();
          }
          cxt.it.definedProperties.add(prop);
          cxt.ok(valid);
        }
        function hasDefault(prop) {
          return it.opts.useDefaults && !it.compositeRule && schema[prop].default !== void 0;
        }
        function applyPropertySchema(prop) {
          cxt.subschema({
            keyword: "properties",
            schemaProp: prop,
            dataProp: prop
          }, valid);
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/patternProperties.js
var require_patternProperties = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/patternProperties.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var code_1 = require_code2();
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var util_2 = require_util();
    var def = {
      keyword: "patternProperties",
      type: "object",
      schemaType: "object",
      code(cxt) {
        const { gen, schema, data, parentSchema, it } = cxt;
        const { opts } = it;
        const patterns = (0, code_1.allSchemaProperties)(schema);
        const alwaysValidPatterns = patterns.filter((p) => (0, util_1.alwaysValidSchema)(it, schema[p]));
        if (patterns.length === 0 || alwaysValidPatterns.length === patterns.length && (!it.opts.unevaluated || it.props === true)) {
          return;
        }
        const checkProperties = opts.strictSchema && !opts.allowMatchingProperties && parentSchema.properties;
        const valid = gen.name("valid");
        if (it.props !== true && !(it.props instanceof codegen_1.Name)) {
          it.props = (0, util_2.evaluatedPropsToName)(gen, it.props);
        }
        const { props } = it;
        validatePatternProperties();
        function validatePatternProperties() {
          for (const pat of patterns) {
            if (checkProperties)
              checkMatchingProperties(pat);
            if (it.allErrors) {
              validateProperties(pat);
            } else {
              gen.var(valid, true);
              validateProperties(pat);
              gen.if(valid);
            }
          }
        }
        function checkMatchingProperties(pat) {
          for (const prop in checkProperties) {
            if (new RegExp(pat).test(prop)) {
              (0, util_1.checkStrictMode)(it, `property ${prop} matches pattern ${pat} (use allowMatchingProperties)`);
            }
          }
        }
        function validateProperties(pat) {
          gen.forIn("key", data, (key) => {
            gen.if((0, codegen_1._)`${(0, code_1.usePattern)(cxt, pat)}.test(${key})`, () => {
              const alwaysValid = alwaysValidPatterns.includes(pat);
              if (!alwaysValid) {
                cxt.subschema({
                  keyword: "patternProperties",
                  schemaProp: pat,
                  dataProp: key,
                  dataPropType: util_2.Type.Str
                }, valid);
              }
              if (it.opts.unevaluated && props !== true) {
                gen.assign((0, codegen_1._)`${props}[${key}]`, true);
              } else if (!alwaysValid && !it.allErrors) {
                gen.if((0, codegen_1.not)(valid), () => gen.break());
              }
            });
          });
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/not.js
var require_not = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/not.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var util_1 = require_util();
    var def = {
      keyword: "not",
      schemaType: ["object", "boolean"],
      trackErrors: true,
      code(cxt) {
        const { gen, schema, it } = cxt;
        if ((0, util_1.alwaysValidSchema)(it, schema)) {
          cxt.fail();
          return;
        }
        const valid = gen.name("valid");
        cxt.subschema({
          keyword: "not",
          compositeRule: true,
          createErrors: false,
          allErrors: false
        }, valid);
        cxt.failResult(valid, () => cxt.reset(), () => cxt.error());
      },
      error: { message: "must NOT be valid" }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/anyOf.js
var require_anyOf = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/anyOf.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var code_1 = require_code2();
    var def = {
      keyword: "anyOf",
      schemaType: "array",
      trackErrors: true,
      code: code_1.validateUnion,
      error: { message: "must match a schema in anyOf" }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/oneOf.js
var require_oneOf = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/oneOf.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var error = {
      message: "must match exactly one schema in oneOf",
      params: ({ params }) => (0, codegen_1._)`{passingSchemas: ${params.passing}}`
    };
    var def = {
      keyword: "oneOf",
      schemaType: "array",
      trackErrors: true,
      error,
      code(cxt) {
        const { gen, schema, parentSchema, it } = cxt;
        if (!Array.isArray(schema))
          throw new Error("ajv implementation error");
        if (it.opts.discriminator && parentSchema.discriminator)
          return;
        const schArr = schema;
        const valid = gen.let("valid", false);
        const passing = gen.let("passing", null);
        const schValid = gen.name("_valid");
        cxt.setParams({ passing });
        gen.block(validateOneOf);
        cxt.result(valid, () => cxt.reset(), () => cxt.error(true));
        function validateOneOf() {
          schArr.forEach((sch, i) => {
            let schCxt;
            if ((0, util_1.alwaysValidSchema)(it, sch)) {
              gen.var(schValid, true);
            } else {
              schCxt = cxt.subschema({
                keyword: "oneOf",
                schemaProp: i,
                compositeRule: true
              }, schValid);
            }
            if (i > 0) {
              gen.if((0, codegen_1._)`${schValid} && ${valid}`).assign(valid, false).assign(passing, (0, codegen_1._)`[${passing}, ${i}]`).else();
            }
            gen.if(schValid, () => {
              gen.assign(valid, true);
              gen.assign(passing, i);
              if (schCxt)
                cxt.mergeEvaluated(schCxt, codegen_1.Name);
            });
          });
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/allOf.js
var require_allOf = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/allOf.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var util_1 = require_util();
    var def = {
      keyword: "allOf",
      schemaType: "array",
      code(cxt) {
        const { gen, schema, it } = cxt;
        if (!Array.isArray(schema))
          throw new Error("ajv implementation error");
        const valid = gen.name("valid");
        schema.forEach((sch, i) => {
          if ((0, util_1.alwaysValidSchema)(it, sch))
            return;
          const schCxt = cxt.subschema({ keyword: "allOf", schemaProp: i }, valid);
          cxt.ok(valid);
          cxt.mergeEvaluated(schCxt);
        });
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/if.js
var require_if = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/if.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var error = {
      message: ({ params }) => (0, codegen_1.str)`must match "${params.ifClause}" schema`,
      params: ({ params }) => (0, codegen_1._)`{failingKeyword: ${params.ifClause}}`
    };
    var def = {
      keyword: "if",
      schemaType: ["object", "boolean"],
      trackErrors: true,
      error,
      code(cxt) {
        const { gen, parentSchema, it } = cxt;
        if (parentSchema.then === void 0 && parentSchema.else === void 0) {
          (0, util_1.checkStrictMode)(it, '"if" without "then" and "else" is ignored');
        }
        const hasThen = hasSchema(it, "then");
        const hasElse = hasSchema(it, "else");
        if (!hasThen && !hasElse)
          return;
        const valid = gen.let("valid", true);
        const schValid = gen.name("_valid");
        validateIf();
        cxt.reset();
        if (hasThen && hasElse) {
          const ifClause = gen.let("ifClause");
          cxt.setParams({ ifClause });
          gen.if(schValid, validateClause("then", ifClause), validateClause("else", ifClause));
        } else if (hasThen) {
          gen.if(schValid, validateClause("then"));
        } else {
          gen.if((0, codegen_1.not)(schValid), validateClause("else"));
        }
        cxt.pass(valid, () => cxt.error(true));
        function validateIf() {
          const schCxt = cxt.subschema({
            keyword: "if",
            compositeRule: true,
            createErrors: false,
            allErrors: false
          }, schValid);
          cxt.mergeEvaluated(schCxt);
        }
        function validateClause(keyword, ifClause) {
          return () => {
            const schCxt = cxt.subschema({ keyword }, schValid);
            gen.assign(valid, schValid);
            cxt.mergeValidEvaluated(schCxt, valid);
            if (ifClause)
              gen.assign(ifClause, (0, codegen_1._)`${keyword}`);
            else
              cxt.setParams({ ifClause: keyword });
          };
        }
      }
    };
    function hasSchema(it, keyword) {
      const schema = it.schema[keyword];
      return schema !== void 0 && !(0, util_1.alwaysValidSchema)(it, schema);
    }
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/thenElse.js
var require_thenElse = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/thenElse.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var util_1 = require_util();
    var def = {
      keyword: ["then", "else"],
      schemaType: ["object", "boolean"],
      code({ keyword, parentSchema, it }) {
        if (parentSchema.if === void 0)
          (0, util_1.checkStrictMode)(it, `"${keyword}" without "if" is ignored`);
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/index.js
var require_applicator = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/index.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var additionalItems_1 = require_additionalItems();
    var prefixItems_1 = require_prefixItems();
    var items_1 = require_items();
    var items2020_1 = require_items2020();
    var contains_1 = require_contains();
    var dependencies_1 = require_dependencies();
    var propertyNames_1 = require_propertyNames();
    var additionalProperties_1 = require_additionalProperties();
    var properties_1 = require_properties();
    var patternProperties_1 = require_patternProperties();
    var not_1 = require_not();
    var anyOf_1 = require_anyOf();
    var oneOf_1 = require_oneOf();
    var allOf_1 = require_allOf();
    var if_1 = require_if();
    var thenElse_1 = require_thenElse();
    function getApplicator(draft2020 = false) {
      const applicator = [
        // any
        not_1.default,
        anyOf_1.default,
        oneOf_1.default,
        allOf_1.default,
        if_1.default,
        thenElse_1.default,
        // object
        propertyNames_1.default,
        additionalProperties_1.default,
        dependencies_1.default,
        properties_1.default,
        patternProperties_1.default
      ];
      if (draft2020)
        applicator.push(prefixItems_1.default, items2020_1.default);
      else
        applicator.push(additionalItems_1.default, items_1.default);
      applicator.push(contains_1.default);
      return applicator;
    }
    exports.default = getApplicator;
  }
});

// node_modules/ajv/dist/vocabularies/format/format.js
var require_format = __commonJS({
  "node_modules/ajv/dist/vocabularies/format/format.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var error = {
      message: ({ schemaCode }) => (0, codegen_1.str)`must match format "${schemaCode}"`,
      params: ({ schemaCode }) => (0, codegen_1._)`{format: ${schemaCode}}`
    };
    var def = {
      keyword: "format",
      type: ["number", "string"],
      schemaType: "string",
      $data: true,
      error,
      code(cxt, ruleType) {
        const { gen, data, $data, schema, schemaCode, it } = cxt;
        const { opts, errSchemaPath, schemaEnv, self } = it;
        if (!opts.validateFormats)
          return;
        if ($data)
          validate$DataFormat();
        else
          validateFormat();
        function validate$DataFormat() {
          const fmts = gen.scopeValue("formats", {
            ref: self.formats,
            code: opts.code.formats
          });
          const fDef = gen.const("fDef", (0, codegen_1._)`${fmts}[${schemaCode}]`);
          const fType = gen.let("fType");
          const format = gen.let("format");
          gen.if((0, codegen_1._)`typeof ${fDef} == "object" && !(${fDef} instanceof RegExp)`, () => gen.assign(fType, (0, codegen_1._)`${fDef}.type || "string"`).assign(format, (0, codegen_1._)`${fDef}.validate`), () => gen.assign(fType, (0, codegen_1._)`"string"`).assign(format, fDef));
          cxt.fail$data((0, codegen_1.or)(unknownFmt(), invalidFmt()));
          function unknownFmt() {
            if (opts.strictSchema === false)
              return codegen_1.nil;
            return (0, codegen_1._)`${schemaCode} && !${format}`;
          }
          function invalidFmt() {
            const callFormat = schemaEnv.$async ? (0, codegen_1._)`(${fDef}.async ? await ${format}(${data}) : ${format}(${data}))` : (0, codegen_1._)`${format}(${data})`;
            const validData = (0, codegen_1._)`(typeof ${format} == "function" ? ${callFormat} : ${format}.test(${data}))`;
            return (0, codegen_1._)`${format} && ${format} !== true && ${fType} === ${ruleType} && !${validData}`;
          }
        }
        function validateFormat() {
          const formatDef = self.formats[schema];
          if (!formatDef) {
            unknownFormat();
            return;
          }
          if (formatDef === true)
            return;
          const [fmtType, format, fmtRef] = getFormat(formatDef);
          if (fmtType === ruleType)
            cxt.pass(validCondition());
          function unknownFormat() {
            if (opts.strictSchema === false) {
              self.logger.warn(unknownMsg());
              return;
            }
            throw new Error(unknownMsg());
            function unknownMsg() {
              return `unknown format "${schema}" ignored in schema at path "${errSchemaPath}"`;
            }
          }
          function getFormat(fmtDef) {
            const code = fmtDef instanceof RegExp ? (0, codegen_1.regexpCode)(fmtDef) : opts.code.formats ? (0, codegen_1._)`${opts.code.formats}${(0, codegen_1.getProperty)(schema)}` : void 0;
            const fmt = gen.scopeValue("formats", { key: schema, ref: fmtDef, code });
            if (typeof fmtDef == "object" && !(fmtDef instanceof RegExp)) {
              return [fmtDef.type || "string", fmtDef.validate, (0, codegen_1._)`${fmt}.validate`];
            }
            return ["string", fmtDef, fmt];
          }
          function validCondition() {
            if (typeof formatDef == "object" && !(formatDef instanceof RegExp) && formatDef.async) {
              if (!schemaEnv.$async)
                throw new Error("async format in sync schema");
              return (0, codegen_1._)`await ${fmtRef}(${data})`;
            }
            return typeof format == "function" ? (0, codegen_1._)`${fmtRef}(${data})` : (0, codegen_1._)`${fmtRef}.test(${data})`;
          }
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/format/index.js
var require_format2 = __commonJS({
  "node_modules/ajv/dist/vocabularies/format/index.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var format_1 = require_format();
    var format = [format_1.default];
    exports.default = format;
  }
});

// node_modules/ajv/dist/vocabularies/metadata.js
var require_metadata = __commonJS({
  "node_modules/ajv/dist/vocabularies/metadata.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.contentVocabulary = exports.metadataVocabulary = void 0;
    exports.metadataVocabulary = [
      "title",
      "description",
      "default",
      "deprecated",
      "readOnly",
      "writeOnly",
      "examples"
    ];
    exports.contentVocabulary = [
      "contentMediaType",
      "contentEncoding",
      "contentSchema"
    ];
  }
});

// node_modules/ajv/dist/vocabularies/draft7.js
var require_draft7 = __commonJS({
  "node_modules/ajv/dist/vocabularies/draft7.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var core_1 = require_core2();
    var validation_1 = require_validation();
    var applicator_1 = require_applicator();
    var format_1 = require_format2();
    var metadata_1 = require_metadata();
    var draft7Vocabularies = [
      core_1.default,
      validation_1.default,
      (0, applicator_1.default)(),
      format_1.default,
      metadata_1.metadataVocabulary,
      metadata_1.contentVocabulary
    ];
    exports.default = draft7Vocabularies;
  }
});

// node_modules/ajv/dist/vocabularies/discriminator/types.js
var require_types = __commonJS({
  "node_modules/ajv/dist/vocabularies/discriminator/types.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.DiscrError = void 0;
    var DiscrError;
    (function(DiscrError2) {
      DiscrError2["Tag"] = "tag";
      DiscrError2["Mapping"] = "mapping";
    })(DiscrError || (exports.DiscrError = DiscrError = {}));
  }
});

// node_modules/ajv/dist/vocabularies/discriminator/index.js
var require_discriminator = __commonJS({
  "node_modules/ajv/dist/vocabularies/discriminator/index.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var types_1 = require_types();
    var compile_1 = require_compile();
    var ref_error_1 = require_ref_error();
    var util_1 = require_util();
    var error = {
      message: ({ params: { discrError, tagName } }) => discrError === types_1.DiscrError.Tag ? `tag "${tagName}" must be string` : `value of tag "${tagName}" must be in oneOf`,
      params: ({ params: { discrError, tag, tagName } }) => (0, codegen_1._)`{error: ${discrError}, tag: ${tagName}, tagValue: ${tag}}`
    };
    var def = {
      keyword: "discriminator",
      type: "object",
      schemaType: "object",
      error,
      code(cxt) {
        const { gen, data, schema, parentSchema, it } = cxt;
        const { oneOf } = parentSchema;
        if (!it.opts.discriminator) {
          throw new Error("discriminator: requires discriminator option");
        }
        const tagName = schema.propertyName;
        if (typeof tagName != "string")
          throw new Error("discriminator: requires propertyName");
        if (schema.mapping)
          throw new Error("discriminator: mapping is not supported");
        if (!oneOf)
          throw new Error("discriminator: requires oneOf keyword");
        const valid = gen.let("valid", false);
        const tag = gen.const("tag", (0, codegen_1._)`${data}${(0, codegen_1.getProperty)(tagName)}`);
        gen.if((0, codegen_1._)`typeof ${tag} == "string"`, () => validateMapping(), () => cxt.error(false, { discrError: types_1.DiscrError.Tag, tag, tagName }));
        cxt.ok(valid);
        function validateMapping() {
          const mapping = getMapping();
          gen.if(false);
          for (const tagValue in mapping) {
            gen.elseIf((0, codegen_1._)`${tag} === ${tagValue}`);
            gen.assign(valid, applyTagSchema(mapping[tagValue]));
          }
          gen.else();
          cxt.error(false, { discrError: types_1.DiscrError.Mapping, tag, tagName });
          gen.endIf();
        }
        function applyTagSchema(schemaProp) {
          const _valid = gen.name("valid");
          const schCxt = cxt.subschema({ keyword: "oneOf", schemaProp }, _valid);
          cxt.mergeEvaluated(schCxt, codegen_1.Name);
          return _valid;
        }
        function getMapping() {
          var _a;
          const oneOfMapping = {};
          const topRequired = hasRequired(parentSchema);
          let tagRequired = true;
          for (let i = 0; i < oneOf.length; i++) {
            let sch = oneOf[i];
            if ((sch === null || sch === void 0 ? void 0 : sch.$ref) && !(0, util_1.schemaHasRulesButRef)(sch, it.self.RULES)) {
              const ref = sch.$ref;
              sch = compile_1.resolveRef.call(it.self, it.schemaEnv.root, it.baseId, ref);
              if (sch instanceof compile_1.SchemaEnv)
                sch = sch.schema;
              if (sch === void 0)
                throw new ref_error_1.default(it.opts.uriResolver, it.baseId, ref);
            }
            const propSch = (_a = sch === null || sch === void 0 ? void 0 : sch.properties) === null || _a === void 0 ? void 0 : _a[tagName];
            if (typeof propSch != "object") {
              throw new Error(`discriminator: oneOf subschemas (or referenced schemas) must have "properties/${tagName}"`);
            }
            tagRequired = tagRequired && (topRequired || hasRequired(sch));
            addMappings(propSch, i);
          }
          if (!tagRequired)
            throw new Error(`discriminator: "${tagName}" must be required`);
          return oneOfMapping;
          function hasRequired({ required }) {
            return Array.isArray(required) && required.includes(tagName);
          }
          function addMappings(sch, i) {
            if (sch.const) {
              addMapping(sch.const, i);
            } else if (sch.enum) {
              for (const tagValue of sch.enum) {
                addMapping(tagValue, i);
              }
            } else {
              throw new Error(`discriminator: "properties/${tagName}" must have "const" or "enum"`);
            }
          }
          function addMapping(tagValue, i) {
            if (typeof tagValue != "string" || tagValue in oneOfMapping) {
              throw new Error(`discriminator: "${tagName}" values must be unique strings`);
            }
            oneOfMapping[tagValue] = i;
          }
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/refs/json-schema-draft-07.json
var require_json_schema_draft_07 = __commonJS({
  "node_modules/ajv/dist/refs/json-schema-draft-07.json"(exports, module) {
    module.exports = {
      $schema: "http://json-schema.org/draft-07/schema#",
      $id: "http://json-schema.org/draft-07/schema#",
      title: "Core schema meta-schema",
      definitions: {
        schemaArray: {
          type: "array",
          minItems: 1,
          items: { $ref: "#" }
        },
        nonNegativeInteger: {
          type: "integer",
          minimum: 0
        },
        nonNegativeIntegerDefault0: {
          allOf: [{ $ref: "#/definitions/nonNegativeInteger" }, { default: 0 }]
        },
        simpleTypes: {
          enum: ["array", "boolean", "integer", "null", "number", "object", "string"]
        },
        stringArray: {
          type: "array",
          items: { type: "string" },
          uniqueItems: true,
          default: []
        }
      },
      type: ["object", "boolean"],
      properties: {
        $id: {
          type: "string",
          format: "uri-reference"
        },
        $schema: {
          type: "string",
          format: "uri"
        },
        $ref: {
          type: "string",
          format: "uri-reference"
        },
        $comment: {
          type: "string"
        },
        title: {
          type: "string"
        },
        description: {
          type: "string"
        },
        default: true,
        readOnly: {
          type: "boolean",
          default: false
        },
        examples: {
          type: "array",
          items: true
        },
        multipleOf: {
          type: "number",
          exclusiveMinimum: 0
        },
        maximum: {
          type: "number"
        },
        exclusiveMaximum: {
          type: "number"
        },
        minimum: {
          type: "number"
        },
        exclusiveMinimum: {
          type: "number"
        },
        maxLength: { $ref: "#/definitions/nonNegativeInteger" },
        minLength: { $ref: "#/definitions/nonNegativeIntegerDefault0" },
        pattern: {
          type: "string",
          format: "regex"
        },
        additionalItems: { $ref: "#" },
        items: {
          anyOf: [{ $ref: "#" }, { $ref: "#/definitions/schemaArray" }],
          default: true
        },
        maxItems: { $ref: "#/definitions/nonNegativeInteger" },
        minItems: { $ref: "#/definitions/nonNegativeIntegerDefault0" },
        uniqueItems: {
          type: "boolean",
          default: false
        },
        contains: { $ref: "#" },
        maxProperties: { $ref: "#/definitions/nonNegativeInteger" },
        minProperties: { $ref: "#/definitions/nonNegativeIntegerDefault0" },
        required: { $ref: "#/definitions/stringArray" },
        additionalProperties: { $ref: "#" },
        definitions: {
          type: "object",
          additionalProperties: { $ref: "#" },
          default: {}
        },
        properties: {
          type: "object",
          additionalProperties: { $ref: "#" },
          default: {}
        },
        patternProperties: {
          type: "object",
          additionalProperties: { $ref: "#" },
          propertyNames: { format: "regex" },
          default: {}
        },
        dependencies: {
          type: "object",
          additionalProperties: {
            anyOf: [{ $ref: "#" }, { $ref: "#/definitions/stringArray" }]
          }
        },
        propertyNames: { $ref: "#" },
        const: true,
        enum: {
          type: "array",
          items: true,
          minItems: 1,
          uniqueItems: true
        },
        type: {
          anyOf: [
            { $ref: "#/definitions/simpleTypes" },
            {
              type: "array",
              items: { $ref: "#/definitions/simpleTypes" },
              minItems: 1,
              uniqueItems: true
            }
          ]
        },
        format: { type: "string" },
        contentMediaType: { type: "string" },
        contentEncoding: { type: "string" },
        if: { $ref: "#" },
        then: { $ref: "#" },
        else: { $ref: "#" },
        allOf: { $ref: "#/definitions/schemaArray" },
        anyOf: { $ref: "#/definitions/schemaArray" },
        oneOf: { $ref: "#/definitions/schemaArray" },
        not: { $ref: "#" }
      },
      default: true
    };
  }
});

// node_modules/ajv/dist/ajv.js
var require_ajv = __commonJS({
  "node_modules/ajv/dist/ajv.js"(exports, module) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.MissingRefError = exports.ValidationError = exports.CodeGen = exports.Name = exports.nil = exports.stringify = exports.str = exports._ = exports.KeywordCxt = exports.Ajv = void 0;
    var core_1 = require_core();
    var draft7_1 = require_draft7();
    var discriminator_1 = require_discriminator();
    var draft7MetaSchema = require_json_schema_draft_07();
    var META_SUPPORT_DATA = ["/properties"];
    var META_SCHEMA_ID = "http://json-schema.org/draft-07/schema";
    var Ajv2 = class extends core_1.default {
      _addVocabularies() {
        super._addVocabularies();
        draft7_1.default.forEach((v) => this.addVocabulary(v));
        if (this.opts.discriminator)
          this.addKeyword(discriminator_1.default);
      }
      _addDefaultMetaSchema() {
        super._addDefaultMetaSchema();
        if (!this.opts.meta)
          return;
        const metaSchema = this.opts.$data ? this.$dataMetaSchema(draft7MetaSchema, META_SUPPORT_DATA) : draft7MetaSchema;
        this.addMetaSchema(metaSchema, META_SCHEMA_ID, false);
        this.refs["http://json-schema.org/schema"] = META_SCHEMA_ID;
      }
      defaultMeta() {
        return this.opts.defaultMeta = super.defaultMeta() || (this.getSchema(META_SCHEMA_ID) ? META_SCHEMA_ID : void 0);
      }
    };
    exports.Ajv = Ajv2;
    module.exports = exports = Ajv2;
    module.exports.Ajv = Ajv2;
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.default = Ajv2;
    var validate_1 = require_validate();
    Object.defineProperty(exports, "KeywordCxt", { enumerable: true, get: function() {
      return validate_1.KeywordCxt;
    } });
    var codegen_1 = require_codegen();
    Object.defineProperty(exports, "_", { enumerable: true, get: function() {
      return codegen_1._;
    } });
    Object.defineProperty(exports, "str", { enumerable: true, get: function() {
      return codegen_1.str;
    } });
    Object.defineProperty(exports, "stringify", { enumerable: true, get: function() {
      return codegen_1.stringify;
    } });
    Object.defineProperty(exports, "nil", { enumerable: true, get: function() {
      return codegen_1.nil;
    } });
    Object.defineProperty(exports, "Name", { enumerable: true, get: function() {
      return codegen_1.Name;
    } });
    Object.defineProperty(exports, "CodeGen", { enumerable: true, get: function() {
      return codegen_1.CodeGen;
    } });
    var validation_error_1 = require_validation_error();
    Object.defineProperty(exports, "ValidationError", { enumerable: true, get: function() {
      return validation_error_1.default;
    } });
    var ref_error_1 = require_ref_error();
    Object.defineProperty(exports, "MissingRefError", { enumerable: true, get: function() {
      return ref_error_1.default;
    } });
  }
});

// node_modules/ajv-formats/dist/formats.js
var require_formats = __commonJS({
  "node_modules/ajv-formats/dist/formats.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.formatNames = exports.fastFormats = exports.fullFormats = void 0;
    function fmtDef(validate2, compare) {
      return { validate: validate2, compare };
    }
    exports.fullFormats = {
      // date: http://tools.ietf.org/html/rfc3339#section-5.6
      date: fmtDef(date, compareDate),
      // date-time: http://tools.ietf.org/html/rfc3339#section-5.6
      time: fmtDef(getTime(true), compareTime),
      "date-time": fmtDef(getDateTime(true), compareDateTime),
      "iso-time": fmtDef(getTime(), compareIsoTime),
      "iso-date-time": fmtDef(getDateTime(), compareIsoDateTime),
      // duration: https://tools.ietf.org/html/rfc3339#appendix-A
      duration: /^P(?!$)((\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+S)?)?|(\d+W)?)$/,
      uri,
      "uri-reference": /^(?:[a-z][a-z0-9+\-.]*:)?(?:\/?\/(?:(?:[a-z0-9\-._~!$&'()*+,;=:]|%[0-9a-f]{2})*@)?(?:\[(?:(?:(?:(?:[0-9a-f]{1,4}:){6}|::(?:[0-9a-f]{1,4}:){5}|(?:[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){4}|(?:(?:[0-9a-f]{1,4}:){0,1}[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){3}|(?:(?:[0-9a-f]{1,4}:){0,2}[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){2}|(?:(?:[0-9a-f]{1,4}:){0,3}[0-9a-f]{1,4})?::[0-9a-f]{1,4}:|(?:(?:[0-9a-f]{1,4}:){0,4}[0-9a-f]{1,4})?::)(?:[0-9a-f]{1,4}:[0-9a-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?))|(?:(?:[0-9a-f]{1,4}:){0,5}[0-9a-f]{1,4})?::[0-9a-f]{1,4}|(?:(?:[0-9a-f]{1,4}:){0,6}[0-9a-f]{1,4})?::)|[Vv][0-9a-f]+\.[a-z0-9\-._~!$&'()*+,;=:]+)\]|(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)|(?:[a-z0-9\-._~!$&'"()*+,;=]|%[0-9a-f]{2})*)(?::\d*)?(?:\/(?:[a-z0-9\-._~!$&'"()*+,;=:@]|%[0-9a-f]{2})*)*|\/(?:(?:[a-z0-9\-._~!$&'"()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[a-z0-9\-._~!$&'"()*+,;=:@]|%[0-9a-f]{2})*)*)?|(?:[a-z0-9\-._~!$&'"()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[a-z0-9\-._~!$&'"()*+,;=:@]|%[0-9a-f]{2})*)*)?(?:\?(?:[a-z0-9\-._~!$&'"()*+,;=:@/?]|%[0-9a-f]{2})*)?(?:#(?:[a-z0-9\-._~!$&'"()*+,;=:@/?]|%[0-9a-f]{2})*)?$/i,
      // uri-template: https://tools.ietf.org/html/rfc6570
      "uri-template": /^(?:(?:[^\x00-\x20"'<>%\\^`{|}]|%[0-9a-f]{2})|\{[+#./;?&=,!@|]?(?:[a-z0-9_]|%[0-9a-f]{2})+(?::[1-9][0-9]{0,3}|\*)?(?:,(?:[a-z0-9_]|%[0-9a-f]{2})+(?::[1-9][0-9]{0,3}|\*)?)*\})*$/i,
      // For the source: https://gist.github.com/dperini/729294
      // For test cases: https://mathiasbynens.be/demo/url-regex
      url: /^(?:https?|ftp):\/\/(?:\S+(?::\S*)?@)?(?:(?!(?:10|127)(?:\.\d{1,3}){3})(?!(?:169\.254|192\.168)(?:\.\d{1,3}){2})(?!172\.(?:1[6-9]|2\d|3[0-1])(?:\.\d{1,3}){2})(?:[1-9]\d?|1\d\d|2[01]\d|22[0-3])(?:\.(?:1?\d{1,2}|2[0-4]\d|25[0-5])){2}(?:\.(?:[1-9]\d?|1\d\d|2[0-4]\d|25[0-4]))|(?:(?:[a-z0-9\u{00a1}-\u{ffff}]+-)*[a-z0-9\u{00a1}-\u{ffff}]+)(?:\.(?:[a-z0-9\u{00a1}-\u{ffff}]+-)*[a-z0-9\u{00a1}-\u{ffff}]+)*(?:\.(?:[a-z\u{00a1}-\u{ffff}]{2,})))(?::\d{2,5})?(?:\/[^\s]*)?$/iu,
      email: /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i,
      hostname: /^(?=.{1,253}\.?$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[-0-9a-z]{0,61}[0-9a-z])?)*\.?$/i,
      // optimized https://www.safaribooksonline.com/library/view/regular-expressions-cookbook/9780596802837/ch07s16.html
      ipv4: /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/,
      ipv6: /^((([0-9a-f]{1,4}:){7}([0-9a-f]{1,4}|:))|(([0-9a-f]{1,4}:){6}(:[0-9a-f]{1,4}|((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3})|:))|(([0-9a-f]{1,4}:){5}(((:[0-9a-f]{1,4}){1,2})|:((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3})|:))|(([0-9a-f]{1,4}:){4}(((:[0-9a-f]{1,4}){1,3})|((:[0-9a-f]{1,4})?:((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(([0-9a-f]{1,4}:){3}(((:[0-9a-f]{1,4}){1,4})|((:[0-9a-f]{1,4}){0,2}:((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(([0-9a-f]{1,4}:){2}(((:[0-9a-f]{1,4}){1,5})|((:[0-9a-f]{1,4}){0,3}:((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(([0-9a-f]{1,4}:){1}(((:[0-9a-f]{1,4}){1,6})|((:[0-9a-f]{1,4}){0,4}:((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(:(((:[0-9a-f]{1,4}){1,7})|((:[0-9a-f]{1,4}){0,5}:((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:)))$/i,
      regex,
      // uuid: http://tools.ietf.org/html/rfc4122
      uuid: /^(?:urn:uuid:)?[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i,
      // JSON-pointer: https://tools.ietf.org/html/rfc6901
      // uri fragment: https://tools.ietf.org/html/rfc3986#appendix-A
      "json-pointer": /^(?:\/(?:[^~/]|~0|~1)*)*$/,
      "json-pointer-uri-fragment": /^#(?:\/(?:[a-z0-9_\-.!$&'()*+,;:=@]|%[0-9a-f]{2}|~0|~1)*)*$/i,
      // relative JSON-pointer: http://tools.ietf.org/html/draft-luff-relative-json-pointer-00
      "relative-json-pointer": /^(?:0|[1-9][0-9]*)(?:#|(?:\/(?:[^~/]|~0|~1)*)*)$/,
      // the following formats are used by the openapi specification: https://spec.openapis.org/oas/v3.0.0#data-types
      // byte: https://github.com/miguelmota/is-base64
      byte,
      // signed 32 bit integer
      int32: { type: "number", validate: validateInt32 },
      // signed 64 bit integer
      int64: { type: "number", validate: validateInt64 },
      // C-type float
      float: { type: "number", validate: validateNumber },
      // C-type double
      double: { type: "number", validate: validateNumber },
      // hint to the UI to hide input strings
      password: true,
      // unchecked string payload
      binary: true
    };
    exports.fastFormats = {
      ...exports.fullFormats,
      date: fmtDef(/^\d\d\d\d-[0-1]\d-[0-3]\d$/, compareDate),
      time: fmtDef(/^(?:[0-2]\d:[0-5]\d:[0-5]\d|23:59:60)(?:\.\d+)?(?:z|[+-]\d\d(?::?\d\d)?)$/i, compareTime),
      "date-time": fmtDef(/^\d\d\d\d-[0-1]\d-[0-3]\dt(?:[0-2]\d:[0-5]\d:[0-5]\d|23:59:60)(?:\.\d+)?(?:z|[+-]\d\d(?::?\d\d)?)$/i, compareDateTime),
      "iso-time": fmtDef(/^(?:[0-2]\d:[0-5]\d:[0-5]\d|23:59:60)(?:\.\d+)?(?:z|[+-]\d\d(?::?\d\d)?)?$/i, compareIsoTime),
      "iso-date-time": fmtDef(/^\d\d\d\d-[0-1]\d-[0-3]\d[t\s](?:[0-2]\d:[0-5]\d:[0-5]\d|23:59:60)(?:\.\d+)?(?:z|[+-]\d\d(?::?\d\d)?)?$/i, compareIsoDateTime),
      // uri: https://github.com/mafintosh/is-my-json-valid/blob/master/formats.js
      uri: /^(?:[a-z][a-z0-9+\-.]*:)(?:\/?\/)?[^\s]*$/i,
      "uri-reference": /^(?:(?:[a-z][a-z0-9+\-.]*:)?\/?\/)?(?:[^\\\s#][^\s#]*)?(?:#[^\\\s]*)?$/i,
      // email (sources from jsen validator):
      // http://stackoverflow.com/questions/201323/using-a-regular-expression-to-validate-an-email-address#answer-8829363
      // http://www.w3.org/TR/html5/forms.html#valid-e-mail-address (search for 'wilful violation')
      email: /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/i
    };
    exports.formatNames = Object.keys(exports.fullFormats);
    function isLeapYear(year) {
      return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    }
    var DATE = /^(\d\d\d\d)-(\d\d)-(\d\d)$/;
    var DAYS = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    function date(str) {
      const matches = DATE.exec(str);
      if (!matches)
        return false;
      const year = +matches[1];
      const month = +matches[2];
      const day = +matches[3];
      return month >= 1 && month <= 12 && day >= 1 && day <= (month === 2 && isLeapYear(year) ? 29 : DAYS[month]);
    }
    function compareDate(d1, d2) {
      if (!(d1 && d2))
        return void 0;
      if (d1 > d2)
        return 1;
      if (d1 < d2)
        return -1;
      return 0;
    }
    var TIME = /^(\d\d):(\d\d):(\d\d(?:\.\d+)?)(z|([+-])(\d\d)(?::?(\d\d))?)?$/i;
    function getTime(strictTimeZone) {
      return function time(str) {
        const matches = TIME.exec(str);
        if (!matches)
          return false;
        const hr = +matches[1];
        const min = +matches[2];
        const sec = +matches[3];
        const tz = matches[4];
        const tzSign = matches[5] === "-" ? -1 : 1;
        const tzH = +(matches[6] || 0);
        const tzM = +(matches[7] || 0);
        if (tzH > 23 || tzM > 59 || strictTimeZone && !tz)
          return false;
        if (hr <= 23 && min <= 59 && sec < 60)
          return true;
        const utcMin = min - tzM * tzSign;
        const utcHr = hr - tzH * tzSign - (utcMin < 0 ? 1 : 0);
        return (utcHr === 23 || utcHr === -1) && (utcMin === 59 || utcMin === -1) && sec < 61;
      };
    }
    function compareTime(s1, s2) {
      if (!(s1 && s2))
        return void 0;
      const t1 = (/* @__PURE__ */ new Date("2020-01-01T" + s1)).valueOf();
      const t2 = (/* @__PURE__ */ new Date("2020-01-01T" + s2)).valueOf();
      if (!(t1 && t2))
        return void 0;
      return t1 - t2;
    }
    function compareIsoTime(t1, t2) {
      if (!(t1 && t2))
        return void 0;
      const a1 = TIME.exec(t1);
      const a2 = TIME.exec(t2);
      if (!(a1 && a2))
        return void 0;
      t1 = a1[1] + a1[2] + a1[3];
      t2 = a2[1] + a2[2] + a2[3];
      if (t1 > t2)
        return 1;
      if (t1 < t2)
        return -1;
      return 0;
    }
    var DATE_TIME_SEPARATOR = /t|\s/i;
    function getDateTime(strictTimeZone) {
      const time = getTime(strictTimeZone);
      return function date_time(str) {
        const dateTime = str.split(DATE_TIME_SEPARATOR);
        return dateTime.length === 2 && date(dateTime[0]) && time(dateTime[1]);
      };
    }
    function compareDateTime(dt1, dt2) {
      if (!(dt1 && dt2))
        return void 0;
      const d1 = new Date(dt1).valueOf();
      const d2 = new Date(dt2).valueOf();
      if (!(d1 && d2))
        return void 0;
      return d1 - d2;
    }
    function compareIsoDateTime(dt1, dt2) {
      if (!(dt1 && dt2))
        return void 0;
      const [d1, t1] = dt1.split(DATE_TIME_SEPARATOR);
      const [d2, t2] = dt2.split(DATE_TIME_SEPARATOR);
      const res = compareDate(d1, d2);
      if (res === void 0)
        return void 0;
      return res || compareTime(t1, t2);
    }
    var NOT_URI_FRAGMENT = /\/|:/;
    var URI = /^(?:[a-z][a-z0-9+\-.]*:)(?:\/?\/(?:(?:[a-z0-9\-._~!$&'()*+,;=:]|%[0-9a-f]{2})*@)?(?:\[(?:(?:(?:(?:[0-9a-f]{1,4}:){6}|::(?:[0-9a-f]{1,4}:){5}|(?:[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){4}|(?:(?:[0-9a-f]{1,4}:){0,1}[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){3}|(?:(?:[0-9a-f]{1,4}:){0,2}[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){2}|(?:(?:[0-9a-f]{1,4}:){0,3}[0-9a-f]{1,4})?::[0-9a-f]{1,4}:|(?:(?:[0-9a-f]{1,4}:){0,4}[0-9a-f]{1,4})?::)(?:[0-9a-f]{1,4}:[0-9a-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?))|(?:(?:[0-9a-f]{1,4}:){0,5}[0-9a-f]{1,4})?::[0-9a-f]{1,4}|(?:(?:[0-9a-f]{1,4}:){0,6}[0-9a-f]{1,4})?::)|[Vv][0-9a-f]+\.[a-z0-9\-._~!$&'()*+,;=:]+)\]|(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)|(?:[a-z0-9\-._~!$&'()*+,;=]|%[0-9a-f]{2})*)(?::\d*)?(?:\/(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*|\/(?:(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*)?|(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*)(?:\?(?:[a-z0-9\-._~!$&'()*+,;=:@/?]|%[0-9a-f]{2})*)?(?:#(?:[a-z0-9\-._~!$&'()*+,;=:@/?]|%[0-9a-f]{2})*)?$/i;
    function uri(str) {
      return NOT_URI_FRAGMENT.test(str) && URI.test(str);
    }
    var BYTE = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/gm;
    function byte(str) {
      BYTE.lastIndex = 0;
      return BYTE.test(str);
    }
    var MIN_INT32 = -(2 ** 31);
    var MAX_INT32 = 2 ** 31 - 1;
    function validateInt32(value) {
      return Number.isInteger(value) && value <= MAX_INT32 && value >= MIN_INT32;
    }
    function validateInt64(value) {
      return Number.isInteger(value);
    }
    function validateNumber() {
      return true;
    }
    var Z_ANCHOR = /[^\\]\\Z/;
    function regex(str) {
      if (Z_ANCHOR.test(str))
        return false;
      try {
        new RegExp(str);
        return true;
      } catch (e) {
        return false;
      }
    }
  }
});

// node_modules/ajv-formats/dist/limit.js
var require_limit = __commonJS({
  "node_modules/ajv-formats/dist/limit.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.formatLimitDefinition = void 0;
    var ajv_1 = require_ajv();
    var codegen_1 = require_codegen();
    var ops = codegen_1.operators;
    var KWDs = {
      formatMaximum: { okStr: "<=", ok: ops.LTE, fail: ops.GT },
      formatMinimum: { okStr: ">=", ok: ops.GTE, fail: ops.LT },
      formatExclusiveMaximum: { okStr: "<", ok: ops.LT, fail: ops.GTE },
      formatExclusiveMinimum: { okStr: ">", ok: ops.GT, fail: ops.LTE }
    };
    var error = {
      message: ({ keyword, schemaCode }) => (0, codegen_1.str)`should be ${KWDs[keyword].okStr} ${schemaCode}`,
      params: ({ keyword, schemaCode }) => (0, codegen_1._)`{comparison: ${KWDs[keyword].okStr}, limit: ${schemaCode}}`
    };
    exports.formatLimitDefinition = {
      keyword: Object.keys(KWDs),
      type: "string",
      schemaType: "string",
      $data: true,
      error,
      code(cxt) {
        const { gen, data, schemaCode, keyword, it } = cxt;
        const { opts, self } = it;
        if (!opts.validateFormats)
          return;
        const fCxt = new ajv_1.KeywordCxt(it, self.RULES.all.format.definition, "format");
        if (fCxt.$data)
          validate$DataFormat();
        else
          validateFormat();
        function validate$DataFormat() {
          const fmts = gen.scopeValue("formats", {
            ref: self.formats,
            code: opts.code.formats
          });
          const fmt = gen.const("fmt", (0, codegen_1._)`${fmts}[${fCxt.schemaCode}]`);
          cxt.fail$data((0, codegen_1.or)((0, codegen_1._)`typeof ${fmt} != "object"`, (0, codegen_1._)`${fmt} instanceof RegExp`, (0, codegen_1._)`typeof ${fmt}.compare != "function"`, compareCode(fmt)));
        }
        function validateFormat() {
          const format = fCxt.schema;
          const fmtDef = self.formats[format];
          if (!fmtDef || fmtDef === true)
            return;
          if (typeof fmtDef != "object" || fmtDef instanceof RegExp || typeof fmtDef.compare != "function") {
            throw new Error(`"${keyword}": format "${format}" does not define "compare" function`);
          }
          const fmt = gen.scopeValue("formats", {
            key: format,
            ref: fmtDef,
            code: opts.code.formats ? (0, codegen_1._)`${opts.code.formats}${(0, codegen_1.getProperty)(format)}` : void 0
          });
          cxt.fail$data(compareCode(fmt));
        }
        function compareCode(fmt) {
          return (0, codegen_1._)`${fmt}.compare(${data}, ${schemaCode}) ${KWDs[keyword].fail} 0`;
        }
      },
      dependencies: ["format"]
    };
    var formatLimitPlugin = (ajv) => {
      ajv.addKeyword(exports.formatLimitDefinition);
      return ajv;
    };
    exports.default = formatLimitPlugin;
  }
});

// node_modules/ajv-formats/dist/index.js
var require_dist = __commonJS({
  "node_modules/ajv-formats/dist/index.js"(exports, module) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var formats_1 = require_formats();
    var limit_1 = require_limit();
    var codegen_1 = require_codegen();
    var fullName = new codegen_1.Name("fullFormats");
    var fastName = new codegen_1.Name("fastFormats");
    var formatsPlugin = (ajv, opts = { keywords: true }) => {
      if (Array.isArray(opts)) {
        addFormats(ajv, opts, formats_1.fullFormats, fullName);
        return ajv;
      }
      const [formats, exportName] = opts.mode === "fast" ? [formats_1.fastFormats, fastName] : [formats_1.fullFormats, fullName];
      const list = opts.formats || formats_1.formatNames;
      addFormats(ajv, list, formats, exportName);
      if (opts.keywords)
        (0, limit_1.default)(ajv);
      return ajv;
    };
    formatsPlugin.get = (name, mode = "full") => {
      const formats = mode === "fast" ? formats_1.fastFormats : formats_1.fullFormats;
      const f = formats[name];
      if (!f)
        throw new Error(`Unknown format "${name}"`);
      return f;
    };
    function addFormats(ajv, list, fs, exportName) {
      var _a;
      var _b;
      (_a = (_b = ajv.opts.code).formats) !== null && _a !== void 0 ? _a : _b.formats = (0, codegen_1._)`require("ajv-formats/dist/formats").${exportName}`;
      for (const f of list)
        ajv.addFormat(f, fs[f]);
    }
    module.exports = exports = formatsPlugin;
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.default = formatsPlugin;
  }
});

// src/cli.ts
import { parseArgs } from "node:util";

// src/daemon/main.ts
import { randomBytes } from "node:crypto";
import { appendFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import path4 from "node:path";

// src/app.ts
import { AsyncLocalStorage } from "node:async_hooks";
import { createHash as createHash2 } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path2 from "node:path";

// src/core/eventOrder.ts
var APPENDED = 1e12;
var relativeEventFile = (event, writer) => `${eventFolder(event)}/${writer}.jsonl`;
var keyOfNew = (event, ownWriter, line) => {
  const writer = event.writer ?? ownWriter;
  return { writer, path: relativeEventFile(event, writer), line };
};
function compareKeyed(a, aKey, b, bKey) {
  if (a.at !== b.at) return a.at < b.at ? -1 : 1;
  if (aKey.writer !== bKey.writer) return aKey.writer < bKey.writer ? -1 : 1;
  if (aKey.path !== bKey.path) return aKey.path < bKey.path ? -1 : 1;
  return aKey.line - bKey.line;
}
function strictlyIncreasing(now) {
  let last = Number.NEGATIVE_INFINITY;
  return () => {
    const given = now();
    const time = Date.parse(given);
    if (!Number.isNaN(time) && time > last) {
      last = time;
      return given;
    }
    last = Number.isFinite(last) ? last + 1 : Date.now();
    return new Date(last).toISOString();
  };
}

// src/core/events.ts
var REPORT_KINDS = ["impediment", "better_way", "decision", "question", "assumption", "required", "added_step"];

// src/core/marks.ts
function marksOf(events, workflow, workItemId) {
  const isOfTheWorkItem = (id) => workItemId === void 0 || id === workItemId;
  const shown = workflow.measures.filter((measure) => measure.show);
  const promptByEventId = new Map(events.flatMap((event) => event.type === "work_trace" && event.prompt !== void 0 ? [[event.id, event.prompt]] : []));
  const atByEventId = new Map(events.map((event) => [event.id, event.at]));
  const occurrenceMarks = [];
  for (const event of measureJudgementEventsOf(events)) {
    if (!isOfTheWorkItem(event.work_item_id)) continue;
    for (const judgement of event.measured) {
      if (!shown.some((measure) => measure.name === judgement.measure)) continue;
      for (const occurrence of judgement.occurrences) {
        occurrenceMarks.push({
          measure: judgement.measure,
          work_item_id: event.work_item_id,
          step_guid: occurrence.step_guid,
          at: occurrence.events.map((id) => atByEventId.get(id) ?? "").filter(Boolean).sort()[0] ?? event.at,
          why: occurrence.why,
          prompts: occurrence.events.flatMap((id) => promptByEventId.get(id) ?? [])
        });
      }
    }
  }
  const judgedItemIds = new Set(judgedMeasuresOf(events).keys());
  const measures = shown.map((measure) => ({ name: measure.name, short: measure.short, color: measure.color, definition: measure.definition }));
  return { measures, marks: occurrenceMarks.filter((mark) => judgedItemIds.has(mark.work_item_id)).sort((a, b) => a.at.localeCompare(b.at)) };
}
var countsByMeasure = (measures, marks) => measures.flatMap((measure) => {
  const count2 = marks.filter((mark) => mark.measure === measure.name).length;
  return count2 ? [{ measure: measure.name, count: count2 }] : [];
});

// src/core/tokenViews.ts
var rounded = (value) => Math.round(value);
function totalsOf(buckets) {
  let cost = 0;
  const lines = buckets.map((bucket) => {
    const lineCost = costOfBucket(bucket);
    cost = lineCost === null || cost === null ? null : cost + lineCost;
    const kinds = countsOf([bucket]);
    return {
      model: bucket.model,
      speed: bucket.speed,
      ...bucket.tier ? { tier: bucket.tier } : {},
      replies: rounded(bucket.replies),
      tokens: rounded(totalTokens(kinds)),
      kinds: Object.fromEntries(Object.entries(kinds).map(([kind, value]) => [kind, rounded(value)])),
      cost: lineCost
    };
  });
  return { tokens: rounded(totalTokens(countsOf(buckets))), cost, lines: lines.sort((a, b) => b.tokens - a.tokens) };
}
var startedByOf = (events, workItemId) => {
  const started = events.find((event) => event.type === "work_item_started" && event.work_item_id === workItemId);
  return started?.drillmaster_version;
};
function itemTokensView(events, workItemId, byItem = tokensByItem(events)) {
  const tokens = byItem.get(workItemId);
  const partial = [...new Set(Object.values(tokenMeasuresOf(tokens, startedByOf(events, workItemId)).leftOut))];
  return {
    agent: tokens?.agentRead && (tokens.agent.length || !tokens.agentAfterClosing.length) ? totalsOf(tokens.agent) : null,
    agent_after_delivery: tokens?.agentAfterClosing.length ? totalsOf(tokens.agentAfterClosing) : null,
    drillmaster: totalsOf(tokens?.drillmaster ?? []),
    drillmaster_calls: tokens?.drillmasterCalls ?? 0,
    partial
  };
}
function stepTokensOf(events, workItemId, lastStep, byItem = tokensByItem(events)) {
  const tokens = byItem.get(workItemId);
  const total = totalsOf(tokens ? [...tokens.agent, ...tokens.agentAfterClosing, ...tokens.drillmaster] : []);
  const buckets = new Map(tokens?.atSteps ?? []);
  let noStep = tokens?.atNoStep ?? [];
  if (tokens?.atLastStep.length) {
    if (lastStep === null) noStep = addBuckets(noStep, tokens.atLastStep);
    else buckets.set(lastStep, addBuckets(buckets.get(lastStep) ?? [], tokens.atLastStep));
  }
  const known = !tokens?.stepsUnknown;
  return {
    steps: known ? new Map([...buckets].map(([step, stepBuckets]) => [step, totalsOf(stepBuckets)])) : null,
    no_step: totalsOf(noStep),
    total,
    buckets: known ? buckets : null
  };
}
function tokensOfSteps(stepTokens, stepKeys) {
  if (!stepTokens.buckets) return { tokens: null, cost: null };
  const totals = totalsOf(addBuckets([], stepKeys.flatMap((key) => stepTokens.buckets.get(key) ?? [])));
  return { tokens: totals.tokens, cost: totals.cost };
}
function projectTokens(events) {
  let agent = [];
  let drillmaster = [];
  let unknown2 = 0;
  const byItem = tokensByItem(events);
  for (const tokens of byItem.values()) {
    agent = addBuckets(agent, [...tokens.agent, ...tokens.agentAfterClosing]);
    drillmaster = addBuckets(drillmaster, tokens.drillmaster);
    unknown2 += tokens.drillmasterUnknownAttempts;
  }
  return { items: byItem.size, agent: totalsOf(agent), drillmaster: totalsOf(drillmaster), unknown_reviewer_calls: unknown2 };
}

// src/core/workingTime.ts
var BACKGROUND_TYPES = /* @__PURE__ */ new Set(["tokens_used", "reviewer_used", "measures_judged", "late_measures_judged", "owner_words_judged", "session_transcript"]);
var isOwnEventOfItem = (event, workItemId) => "work_item_id" in event && event.work_item_id === workItemId && !BACKGROUND_TYPES.has(event.type) && !("owner_words" in event && event.owner_words);
var CLOSING_TYPES = /* @__PURE__ */ new Set(["work_item_stopped", "work_item_delivered", "work_item_abandoned"]);
function holdingsOf(events, workItemId) {
  const holdings = [];
  let open2 = null;
  const close = (to) => {
    if (!open2) return;
    holdings.push({ from: open2.from, to: to < open2.from ? open2.from : to, session: open2.session });
    open2 = null;
  };
  for (const event of events) {
    const onItem = "work_item_id" in event && event.work_item_id === workItemId;
    if (onItem && (event.type === "work_item_started" || event.type === "work_item_resumed")) {
      const session = event.session_id ?? null;
      if (open2 && open2.session !== null && open2.session === session) continue;
      if (open2) close(open2.lastOwn);
      open2 = { from: event.at, session, lastOwn: event.at };
      continue;
    }
    if (!open2) continue;
    if (event.type === "session_bound" && onItem && open2.session === null) {
      open2.session = event.session_id;
      continue;
    }
    if (onItem && CLOSING_TYPES.has(event.type)) {
      close(event.at);
      continue;
    }
    if (event.type === "work_trace" && event.hook === "SessionEnd" && open2.session !== null && event.session_id === open2.session) {
      close(event.at);
      continue;
    }
    if (isOwnEventOfItem(event, workItemId) && (open2.session === null || event.session_id === open2.session) && event.at > open2.lastOwn) open2.lastOwn = event.at;
  }
  if (open2) close(open2.lastOwn);
  return holdings;
}
var MAX_COUNTED_GAP_SECONDS = 30 * 60;
var WAITING_TOOLS = /* @__PURE__ */ new Set(["AskUserQuestion", "ExitPlanMode"]);
function activityOf(events, workItemId) {
  const times = /* @__PURE__ */ new Map();
  const calls = /* @__PURE__ */ new Map();
  const started = /* @__PURE__ */ new Map();
  for (const event of events) {
    if (!isOwnEventOfItem(event, workItemId)) continue;
    const session = "session_id" in event && typeof event.session_id === "string" ? event.session_id : null;
    if (!times.has(session)) times.set(session, []);
    times.get(session).push(secondsAt(event.at));
    if (event.type !== "work_trace" || !event.tool_use_id || WAITING_TOOLS.has(event.tool ?? "")) continue;
    const key = `${session} ${event.tool_use_id}`;
    if (event.hook === "PreToolUse") started.set(key, secondsAt(event.at));
    else if ((event.hook === "PostToolUse" || event.hook === "PostToolUseFailure") && started.has(key)) {
      if (!calls.has(session)) calls.set(session, []);
      calls.get(session).push([started.get(key), secondsAt(event.at)]);
      started.delete(key);
    }
  }
  return { times, calls };
}
function countedSpansOf(holding, activity) {
  const from = secondsAt(holding.from);
  const to = secondsAt(holding.to);
  const ofSession = (map) => holding.session === null ? [...map.values()].flat() : map.get(holding.session) ?? [];
  const points = [.../* @__PURE__ */ new Set([from, to, ...ofSession(activity.times).filter((time) => time > from && time < to)])].sort((a, b) => a - b);
  const calls = ofSession(activity.calls).map(([start, end]) => [Math.max(start, from), Math.min(end, to)]);
  const spans = [];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    if (b - a <= MAX_COUNTED_GAP_SECONDS || calls.some(([start, end]) => start <= a && b <= end)) spans.push([a, b]);
  }
  return spans;
}
var secondsAt = (at) => Math.floor(Date.parse(at) / 1e3);
function workingTimeOf(events, workItemId, state = foldState(events)) {
  const item = state.workItems[workItemId];
  const holdings = item ? holdingsOf(events, workItemId) : [];
  const positions = item?.positions ?? [];
  const lastStep = item ? lastStepOf(item) : null;
  const bySteps = /* @__PURE__ */ new Map();
  let seconds = 0;
  const activity = item ? activityOf(events, workItemId) : void 0;
  for (const [from, to] of holdings.flatMap((holding) => countedSpansOf(holding, activity))) {
    seconds += to - from;
    positions.forEach((position, index) => {
      const start = Math.max(from, index === 0 ? -Infinity : secondsAt(position.at));
      const next = positions[index + 1];
      const end = Math.min(to, next ? secondsAt(next.at) : Infinity);
      if (end <= start) return;
      const key = stepKeyOf(position) ?? lastStep;
      if (key !== null) bySteps.set(key, (bySteps.get(key) ?? 0) + (end - start));
    });
  }
  return { seconds, bySteps, holdings, lastStep };
}
var timeEventsCache = /* @__PURE__ */ new WeakMap();
function timeEventsOf(events, workItemId) {
  let byItem = timeEventsCache.get(events);
  if (!byItem) {
    const own = /* @__PURE__ */ new Map();
    const sessionEnds = [];
    events.forEach((event, index) => {
      if (event.type === "work_trace" && event.hook === "SessionEnd") sessionEnds.push(index);
      else if ("work_item_id" in event && typeof event.work_item_id === "string") {
        if (!own.has(event.work_item_id)) own.set(event.work_item_id, []);
        own.get(event.work_item_id).push(index);
      }
    });
    byItem = /* @__PURE__ */ new Map();
    for (const [id, indexes] of own) {
      const merged = [];
      let i = 0;
      let j = 0;
      while (i < indexes.length || j < sessionEnds.length) {
        if (j >= sessionEnds.length || i < indexes.length && indexes[i] < sessionEnds[j]) merged.push(events[indexes[i++]]);
        else merged.push(events[sessionEnds[j++]]);
      }
      byItem.set(id, merged);
    }
    timeEventsCache.set(events, byItem);
  }
  return byItem.get(workItemId) ?? [];
}
var workingSecondsOf = (events, workItemId, state) => workingTimeOf(timeEventsOf(events, workItemId), workItemId, state ?? foldState(events)).seconds;
var keyOfWorkflowStep = (stage, step) => step.guid || `${stage}.${step.n}`;
var secondsOfStep = (time, stage, step) => time.bySteps.get(keyOfWorkflowStep(stage, step)) ?? 0;

// src/core/toolCalls.ts
var MAX_CALL_TEXT_LENGTH = 110;
var shortened = (text, max = MAX_CALL_TEXT_LENGTH) => text.length > max ? `${text.slice(0, max - 1)}\u2026` : text;
var shownToolName = (tool) => currentToolName(tool.replace(/^mcp__.*?__/, ""));
var GATE_TOOL_NAME = tracedToolPattern([GATE_TOOL]);
var FINISHED_CALL_HOOKS = /* @__PURE__ */ new Set(["PostToolUse", "PostToolUseFailure"]);
function whatCallDid(input, projectDir, max = MAX_CALL_TEXT_LENGTH) {
  if (!input) return "";
  let callArguments;
  try {
    callArguments = JSON.parse(input);
  } catch {
    return shortened(input, max);
  }
  const relativeToProject = (text) => [projectDir, projectDir.replace(/\\/g, "/")].reduce((result, dir) => dir ? result.split(`"${dir}"`).join(".").split(dir).join(".") : result, text).replace(/\.[\\/]/g, "");
  if (typeof callArguments.command === "string") return shortened(relativeToProject(callArguments.command).replace(/^cd \. && /, ""), max);
  if (typeof callArguments.file_path === "string") return relativeToProject(callArguments.file_path).replace(/\\/g, "/");
  if (typeof callArguments.kind === "string" && typeof callArguments.text === "string") return shortened(`${callArguments.kind}: ${callArguments.text}`, max);
  if (typeof callArguments.step === "string") return `step ${callArguments.step.replace(/^step\s+/, "")}`;
  if (typeof callArguments.key === "string") return typeof callArguments.title === "string" ? `${callArguments.key}: ${callArguments.title}` : callArguments.key;
  if (typeof callArguments.title === "string") return callArguments.title;
  if (typeof callArguments.work_item_id === "string") return callArguments.work_item_id;
  if (typeof callArguments.issue === "string") return callArguments.issue;
  return shortened(input, max);
}

// src/core/scoreboards.ts
var NO_STEP_COVERS_IT = "no step covers it";
var STEP_GONE = "a step no longer in the workflow";
var measureNamesOf = (workflow) => [.../* @__PURE__ */ new Set([...COUNTED_MEASURE_NAMES, ...workflow.measures.map((measure) => measure.name)])];
var definitionOf = (workflow, measure) => workflow?.measures.find((candidate) => candidate.name === measure)?.definition;
function stepLabel(versionsNewestFirst, workflow, guid) {
  if (guid === STEP_NOT_RECORDED) return STEP_NOT_RECORDED;
  for (const candidate of [workflow, ...versionsNewestFirst]) {
    const ref = refOfGuid(candidate, guid);
    if (ref?.kind === "step") return `${ref.name} ${ref.title}`;
  }
  return STEP_GONE;
}
function scoreboardsOf(events, at) {
  const until = at ? events.filter((event) => event.at <= at) : events;
  const state = foldState(until);
  const delivered = measureDeliveredItems(until);
  const judgements = judgedMeasuresOf(until);
  const versionsNewestFirst = [...state.versions].reverse();
  const madeAt = /* @__PURE__ */ new Map();
  for (const event of until) {
    if (event.type === "project_initialized" && event.workflow) madeAt.set(event.workflow.version, { at: event.at, note: null });
    if (event.type === "workflow_changed" && !madeAt.has(event.workflow.version)) madeAt.set(event.workflow.version, { at: event.at, note: event.staged?.note ?? null });
  }
  const versions = [...state.versions].sort((a, b) => compareVersions(a.version, b.version)).filter((workflow, index, all) => all.findIndex((other) => other.version === workflow.version) === index);
  const itemsOf2 = (version) => delivered.filter((item) => item.workflow_version === version);
  return versions.map((workflow, index) => {
    const items = itemsOf2(workflow.version);
    const measures = measureNamesOf(workflow).map((name) => {
      const counted = itemsWithMeasure(items, name);
      let before = null;
      let beforeWorkflow;
      for (const earlier of versions.slice(0, index).reverse()) {
        const earlierItems = itemsWithMeasure(itemsOf2(earlier.version), name);
        if (earlierItems.length === 0) continue;
        before = { version: earlier.version, average: averageMeasure(earlierItems, name), items: earlierItems.length };
        beforeWorkflow = earlier;
        break;
      }
      const judged = !isCountedMeasure(name);
      const leftOut = {};
      for (const item of items) {
        const why = item.left_out?.[name];
        if (why) leftOut[why] = (leftOut[why] ?? 0) + 1;
      }
      return {
        name,
        kind: judged ? "judged" : "counted",
        average: averageMeasure(counted, name),
        items: counted.length,
        before,
        definition_changed: judged && before !== null && definitionOf(beforeWorkflow, name) !== definitionOf(workflow, name),
        left_out: leftOut
      };
    });
    const steps = /* @__PURE__ */ new Map();
    const stepOf3 = (label) => {
      let step = steps.get(label);
      if (!step) steps.set(label, step = { step: label, rejections: 0, occurrences: {} });
      return step;
    };
    for (const item of items) {
      for (const [guid, count2] of Object.entries(item.rejections_by_step)) stepOf3(stepLabel(versionsNewestFirst, workflow, guid)).rejections += count2;
      for (const judgement of judgements.get(item.work_item_id) ?? []) {
        for (const occurrence of judgement.occurrences) {
          const step = stepOf3(occurrence.step_guid ? stepLabel(versionsNewestFirst, workflow, occurrence.step_guid) : NO_STEP_COVERS_IT);
          step.occurrences[judgement.measure] = (step.occurrences[judgement.measure] ?? 0) + 1;
        }
      }
    }
    const made = madeAt.get(workflow.version);
    return {
      version: workflow.version,
      at: made?.at ?? null,
      note: made?.note ?? null,
      delivered: items.map((item) => ({ work_item_id: item.work_item_id, issue: item.issue })),
      abandoned: Object.values(state.workItems).filter((item) => item.status === "abandoned" && item.workflow_version === workflow.version).length,
      measures,
      steps: [...steps.values()].sort((a, b) => a.step.localeCompare(b.step, void 0, { numeric: true }))
    };
  });
}
var scoreboardOf = (events, version, at) => scoreboardsOf(events, at).find((scoreboard) => scoreboard.version === version);
function scoreboardLines(scoreboard) {
  const leftOut = (measure) => {
    const reasons = Object.entries(measure.left_out ?? {});
    return reasons.length ? `; left out: ${reasons.map(([why, count2]) => `${count2} ${why}`).join(", ")}` : "";
  };
  const measureLine = (measure) => {
    if (measure.average === null) return `  - ${measure.name}: no items yet${measure.before ? ` (${measure.before.version}: ${measure.before.average}, ${measure.before.items} items)` : ""}${leftOut(measure)}`;
    const before = measure.before ? `; ${measure.before.version}: ${measure.before.average}, ${measure.before.items} items${measure.definition_changed ? ", definition changed" : ""}` : "; no version before to compare";
    return `  - ${measure.name}: ${measure.average}, ${measure.items} items so far${before}${leftOut(measure)}`;
  };
  return [
    `- workflow ${scoreboard.version}: ${scoreboard.delivered.length} items delivered${scoreboard.abandoned ? `, ${scoreboard.abandoned} abandoned` : ""}${scoreboard.note ? `; note: ${scoreboard.note}` : ""}`,
    ...scoreboard.delivered.length ? scoreboard.measures.map(measureLine) : ["  - no work items delivered on it yet"],
    ...scoreboard.steps.map((step) => `  - ${step.step}: ${step.rejections} rejections${Object.keys(step.occurrences).length ? `, ${Object.entries(step.occurrences).map(([measure, count2]) => `${measure} ${count2}`).join(", ")}` : ""}`)
  ];
}

// src/core/changesPage.ts
var stepsOf = (workflow) => workflow.stages.flatMap((stage) => stage.steps.map((step) => ({ ref: stepName(stage.n, step.n), step })));
var rulesOf = (workflow) => workflow.policies.flatMap((policy) => policy.rules.map((rule) => ({ ref: `${policy.name} ${rule.id}`, rule })));
function workflowEdits(from, to) {
  const edits = [];
  const stepsBefore = stepsOf(from);
  for (const { ref, step } of stepsOf(to)) {
    const earlierStep = stepsBefore.find((candidate) => candidate.step.guid === step.guid);
    if (!earlierStep) edits.push({ what: "new", kind: "step", ref: `step ${ref}`, name: step.name, was: null });
    else if (!stepUnchanged(from, to, step.guid)) edits.push({ what: "changed", kind: "step", ref: `step ${ref}`, name: step.name, was: earlierStep.ref !== ref ? `step ${earlierStep.ref}` : null });
    else if (earlierStep.ref !== ref) edits.push({ what: "moved", kind: "step", ref: `step ${ref}`, name: step.name, was: `step ${earlierStep.ref}` });
  }
  const stepGuidsAfter = new Set(stepsOf(to).map(({ step }) => step.guid));
  for (const { ref, step } of stepsBefore) if (!stepGuidsAfter.has(step.guid)) edits.push({ what: "removed", kind: "step", ref: `step ${ref}`, name: step.name, was: null });
  const rulesBefore = rulesOf(from);
  for (const { ref, rule } of rulesOf(to)) {
    const earlierRule = rulesBefore.find((candidate) => candidate.rule.guid === rule.guid);
    if (!earlierRule) edits.push({ what: "new", kind: "rule", ref: `rule ${ref}`, name: rule.rule, was: null });
    else if (canonicalJson(earlierRule.rule) !== canonicalJson(rule)) edits.push({ what: "changed", kind: "rule", ref: `rule ${ref}`, name: rule.rule, was: null });
  }
  const ruleGuidsAfter = new Set(rulesOf(to).map(({ rule }) => rule.guid));
  for (const { ref, rule } of rulesBefore) if (!ruleGuidsAfter.has(rule.guid)) edits.push({ what: "removed", kind: "rule", ref: `rule ${ref}`, name: rule.rule, was: null });
  const [patternBefore, patternAfter] = [from.key_pattern, to.key_pattern];
  if (patternBefore !== patternAfter) {
    const ref = "key pattern";
    if (patternBefore === void 0) edits.push({ what: "new", kind: "key_pattern", ref, name: patternAfter, was: null });
    else if (patternAfter === void 0) edits.push({ what: "removed", kind: "key_pattern", ref, name: patternBefore, was: null });
    else edits.push({ what: "changed", kind: "key_pattern", ref, name: patternAfter, was: patternBefore });
  }
  return edits;
}
function changesView(events, at) {
  const eventsUntilAt = at ? events.filter((event) => event.at <= at) : events;
  const state = foldState(eventsUntilAt);
  const scoreboards = new Map(scoreboardsOf(eventsUntilAt).map((scoreboard) => [scoreboard.version, scoreboard]));
  const eventsSinceStart = eventsUntilAt.slice(eventsUntilAt.findLastIndex((event) => event.type === "project_initialized") + 1);
  const changes = eventsSinceStart.filter((event) => event.type === "workflow_changed");
  return changes.flatMap((change, index) => {
    const from = state.versions[index];
    const to = state.versions[index + 1];
    if (!from || !to || from.stages.length === 0) return [];
    const scoreboard = scoreboards.get(to.version) ?? null;
    const headline = scoreboard?.measures.find((measure) => measure.name === to.objective.measures[0]);
    return [{
      at: change.at,
      from_version: change.workflow_version ?? null,
      version: to.version,
      change: change.reason,
      purpose: change.staged?.changes.length === 1 ? change.staged.changes[0].purpose : null,
      measure: headline?.name ?? null,
      before: headline?.before?.average ?? null,
      after: headline?.average ?? null,
      counted: headline?.items ?? 0,
      scoreboard,
      note: change.staged?.note ?? null,
      edits: workflowEdits(from, to),
      staged: change.staged ? { hand_in: change.staged.hand_in, changes: change.staged.changes } : null
    }];
  }).reverse();
}

// src/core/judgedMeasures.ts
function measuresToJudge(workflow) {
  if (workflow.measures.length === 0) return [];
  return [
    "The measures the workflow defines. Each counts something that should not happen. For each measure, list every occurrence on this work item that its definition counts, judged from everything recorded above, Owner's inputs included.",
    'For each occurrence, name the work step that should have caught it ("3.1"), or null when no step of the workflow covers it; the ids of the recorded events it is about; and why it counts, in one sentence.',
    "List each measure, with no occurrences when nothing counts.",
    ...workflow.measures.map((measure) => `- "${measure.name}": ${measure.definition}`)
  ];
}
var MEASURED_ANSWER_EXAMPLE = '"measured":[{"measure":"<its name>","occurrences":[{"step":"3.1","events":["<event id>"],"why":"<one sentence>"}]}]';
var Occurrence = external_exports.object({ step: external_exports.unknown(), events: external_exports.array(external_exports.string()).catch([]), why: external_exports.string().catch("") });
var MeasuredAnswer = external_exports.array(external_exports.object({ measure: external_exports.string(), occurrences: external_exports.array(Occurrence.loose()).catch([]) }).loose());
var stepGuidOfAnswer = (workflow, step) => {
  const stepRef2 = typeof step === "string" ? /^(?:step\s+)?(\d+)\.(\d+)$/.exec(step.trim()) : null;
  return stepRef2 ? stepGuidAt(workflow, Number(stepRef2[1]), Number(stepRef2[2])) ?? null : null;
};
function readMeasuredAnswer(workflow, itemEventIds, measured) {
  if (workflow.measures.length === 0) return [];
  const parsed = MeasuredAnswer.safeParse(measured);
  if (!parsed.success) return void 0;
  const answered = parsed.data;
  return workflow.measures.map((measure) => ({
    measure: measure.name,
    occurrences: answered.filter((candidate) => candidate.measure === measure.name).flatMap((candidate) => candidate.occurrences).map((occurrence) => ({ step_guid: stepGuidOfAnswer(workflow, occurrence.step), events: occurrence.events.filter((id) => itemEventIds.has(id)), why: occurrence.why }))
  }));
}
var eventLine = (event) => event.type === "work_trace" ? `- ${event.id} ${event.hook}${event.tool ? ` ${event.tool}` : ""}${event.input ? ` ${event.input}` : ""}${event.prompt ? ` Owner: "${event.prompt}"` : ""}` : `- ${JSON.stringify(event)}`;
var MEASURES_ATTEMPTS = 2;
function itemsWaitingForMeasures(events) {
  const closings = firstClosingOf(events);
  const judged = /* @__PURE__ */ new Set();
  const failures = /* @__PURE__ */ new Map();
  for (const event of events) {
    if (event.type === "post_mortem_written" && event.author === "drillmaster") judged.add(event.work_item_id);
    if (event.type !== "measures_judged") continue;
    if (event.measured) judged.add(event.work_item_id);
    else failures.set(event.work_item_id, (failures.get(event.work_item_id) ?? 0) + 1);
  }
  return events.flatMap(
    (event) => event.type === "work_item_delivered" && deliveryCounts(closings, event) && !writtenBeforeMeasuresWereJudged(event.drillmaster_version) && !judged.has(event.work_item_id) && (failures.get(event.work_item_id) ?? 0) < MEASURES_ATTEMPTS ? [event.work_item_id] : []
  );
}

// src/core/ownerInputs.ts
var TAKE_UP_TOOL = tracedToolPattern(TAKE_UP_TOOLS);
var RETROSPECTIVE_TOOL = tracedToolPattern(["workflow_setup", "workflow_retrospective", "workflow_stage"]);
var READ_ONLY_TOOL = tracedToolPattern(READ_ONLY_TOOLS);
var isActingDrillmasterTool = (tool) => /(?:^|__)(work_\w+|workflow_\w+)$/.test(tool) && !READ_ONLY_TOOL.test(tool);
var STOP_TOOL = tracedToolPattern(["work_item_stop"]);
var WORK_CHANGING_TOOLS = /^(Write|Edit|MultiEdit|NotebookEdit)$/;
function ownerInputsOf(events) {
  const decisionWords = new Set(events.flatMap((event) => "owner_words" in event && typeof event.owner_words === "string" ? [event.owner_words] : []));
  const inputs = [];
  const openBySession = /* @__PURE__ */ new Map();
  const deliveredItems = /* @__PURE__ */ new Set();
  const closings = firstClosingOf(events);
  const settle = (sessionId) => openBySession.delete(sessionId);
  const latestBySession = /* @__PURE__ */ new Map();
  const takenUpBy = /* @__PURE__ */ new Map();
  const lastOfSession = /* @__PURE__ */ new Map();
  for (const event of events) {
    if (event.type === "work_item_delivered" && deliveryCounts(closings, event)) deliveredItems.add(event.work_item_id);
    if ((event.type === "work_item_started" || event.type === "work_item_resumed") && event.session_id) takenUpBy.set(event.work_item_id, event.session_id);
    if (event.type === "work_item_stopped" && !event.implicit) {
      const sessionId = event.session_id ?? takenUpBy.get(event.work_item_id);
      const open3 = sessionId === void 0 ? void 0 : openBySession.get(sessionId);
      if (open3 && !open3.takesUp) {
        open3.stopped = true;
        Object.assign(open3.input, { role: "stop", work_item_id: null, after_delivery: false });
      }
      continue;
    }
    const before = "session_id" in event && typeof event.session_id === "string" ? lastOfSession.get(event.session_id) : void 0;
    if (event.type === "session_bound" || event.type === "work_trace") lastOfSession.set(event.session_id, event);
    if (event.type === "session_bound") {
      takenUpBy.set(event.work_item_id, event.session_id);
      const open3 = openBySession.get(event.session_id);
      if (open3?.takesUp) {
        open3.input.work_item_id = event.work_item_id;
        open3.input.after_delivery = deliveredItems.has(event.work_item_id);
        settle(event.session_id);
      }
      continue;
    }
    if (event.type !== "work_trace") continue;
    if (event.hook === "UserPromptSubmit") {
      const input = {
        event_id: event.id,
        at: event.at,
        session_id: event.session_id,
        prompt: event.prompt ?? "",
        role: decisionWords.has(event.id) ? "decision" : "input",
        work_item_id: event.work_item_id,
        stage: event.stage,
        step_guid: event.step_guid ?? null,
        after_delivery: event.work_item_id !== null && deliveredItems.has(event.work_item_id),
        changed_work_after: false
      };
      inputs.push(input);
      if (input.role === "decision") settle(event.session_id);
      else openBySession.set(event.session_id, { input });
      latestBySession.set(event.session_id, input);
      continue;
    }
    if (event.hook === "PostToolUse" && WORK_CHANGING_TOOLS.test(event.tool ?? "")) {
      const latest = latestBySession.get(event.session_id);
      if (latest) latest.changed_work_after = true;
    }
    const open2 = openBySession.get(event.session_id);
    const tookUpNothing = (event.hook === "PostToolUse" || event.hook === "PostToolUseFailure") && !(before?.type === "session_bound");
    if (open2?.takesUp && TAKE_UP_TOOL.test(event.tool ?? "") && tookUpNothing) {
      delete open2.takesUp;
      open2.input.role = open2.stopped ? "stop" : "input";
      continue;
    }
    if (!open2 || open2.takesUp || !event.tool || !isActingDrillmasterTool(event.tool) || STOP_TOOL.test(event.tool)) continue;
    const takeUp = TAKE_UP_TOOL.exec(event.tool)?.[1];
    if (takeUp) {
      open2.input.role = currentToolName(takeUp) === "work_item_start" ? "start" : "resume";
      open2.takesUp = open2.input.role;
      if (event.hook === "PostToolUse" && event.work_item_id && !tookUpNothing) {
        open2.input.work_item_id = event.work_item_id;
        open2.input.after_delivery = deliveredItems.has(event.work_item_id);
        settle(event.session_id);
      }
    } else {
      if (RETROSPECTIVE_TOOL.test(event.tool)) Object.assign(open2.input, { role: "retrospective", work_item_id: null, after_delivery: false });
      settle(event.session_id);
    }
  }
  return inputs;
}
function takeUpsOf(events, workItemId) {
  const lastOfSession = /* @__PURE__ */ new Map();
  const takeUps = [];
  for (const event of events) {
    if (event.type !== "work_trace" && event.type !== "session_bound") continue;
    const before = lastOfSession.get(event.session_id);
    lastOfSession.set(event.session_id, event);
    if (event.type !== "work_trace" || event.hook !== "PostToolUse" || event.work_item_id !== workItemId || event.error || !TAKE_UP_TOOL.test(event.tool ?? "")) continue;
    if (before?.type === "session_bound" && before.work_item_id === workItemId) takeUps.push(event);
  }
  return takeUps;
}
function ownerKeyCandidates(events, takeUp) {
  const before = events.slice(0, events.indexOf(takeUp)).filter((event) => event.type === "work_trace" && event.session_id === takeUp.session_id);
  const role = currentToolName(TAKE_UP_TOOL.exec(takeUp.tool ?? "")?.[1] ?? "") === "work_item_start" ? "start" : "resume";
  const promptIndex = before.findLastIndex((trace) => trace.hook === "UserPromptSubmit");
  const prompt = before[promptIndex];
  const candidates = [];
  const input = prompt && ownerInputsOf(events).find((candidate) => candidate.event_id === prompt.id);
  if (prompt && (input?.role === "start" || input?.role === "resume")) {
    const asked = before.slice(0, promptIndex).findLast((trace) => trace.hook === "Stop" && trace.agent_message);
    candidates.push({ event: prompt, kind: "chat", asked_in: asked ?? null, take_up: role });
  }
  const answered = before.slice(promptIndex + 1).findLast((trace) => trace.hook === "PostToolUse" && /(?:^|__)AskUserQuestion$/.test(trace.tool ?? "") && trace.answers?.length);
  if (answered) {
    const asked = before.findLast((trace) => trace.hook === "PreToolUse" && trace.tool_use_id !== void 0 && trace.tool_use_id === answered.tool_use_id);
    candidates.push({ event: answered, kind: "answer", asked_in: asked ?? null, take_up: role });
  }
  return candidates;
}
var ownerKeyCandidatesOf = (events, workItemId) => takeUpsOf(events, workItemId).flatMap((takeUp) => ownerKeyCandidates(events, takeUp));

// src/core/retro.ts
var STAGE_REVIEW_KIND = "stage_review";
var MEASURES_REVIEW_KIND = "measures";
var MAX_EVENTS_IN_MEASURES_PROMPT = 200;
var MAX_ANSWER_IN_ERROR = 300;
var StepInput = external_exports.object({
  name: external_exports.string().min(1),
  instruction: external_exports.string().min(1),
  gate: GateKind,
  rules: external_exports.array(external_exports.string()),
  report: external_exports.array(external_exports.string()),
  skippable: SkipDecider.optional(),
  update: UpdateLevel.optional(),
  if: external_exports.string().min(1).optional()
}).strict();
var RuleInput = PolicyRule.omit({ guid: true }).strict();
var NewLabel = WorkItemLabel.omit({ guid: true, from_input: true }).strict();
var OldInputOption = external_exports.object({ value: external_exports.string().min(1), description: external_exports.string().min(1) });
var OldInput = external_exports.object({ name: external_exports.string().min(1), options: external_exports.array(OldInputOption).min(2), set_at: external_exports.string().min(1).optional(), by: external_exports.string().optional(), instruction: external_exports.string().min(1) }).strict();
var NewToolCapture = ToolCapture.omit({ guid: true }).strict();
var ChangedCondition = external_exports.string();
var StageRef = external_exports.union([external_exports.string().min(1), external_exports.number().int().nonnegative()]).transform(String);
var Ref = external_exports.string().min(1);
function upgradeLegacyOp(raw) {
  if (!raw || typeof raw !== "object") return raw;
  const op = { ...raw };
  const asInput = (metric) => {
    const { categories, at_step: atStep2, ...input } = metric;
    return { ...input, ...categories ? { options: categories } : {}, ...atStep2 ? { set_at: atStep2 } : {} };
  };
  const position = (at) => `${at.stage}.${at.step}`;
  switch (op.op) {
    case "add_step":
      if (typeof op.after === "number") op.after = op.after === 0 ? "0" : `${op.stage}.${op.after}`;
      break;
    case "change_step":
    case "remove_step":
      if (typeof op.stage === "number" && typeof op.step === "number") {
        op.step = position(op);
        delete op.stage;
      }
      break;
    case "change_rule":
      if ("ref" in op) {
        if (op.rule !== void 0) op.text = op.rule;
        op.rule = op.ref;
        delete op.ref;
      }
      break;
    case "remove_rule":
      if ("ref" in op) {
        op.rule = op.ref;
        delete op.ref;
      }
      break;
    case "set_objective":
      if (Array.isArray(op.measures)) op.measures = op.measures.map(currentMeasureName);
      break;
    case "add_metric": {
      const { at, ...metric } = op.metric ?? {};
      return { op: "add_input", input: asInput(at ? { ...metric, at_step: position(at) } : metric) };
    }
    case "change_metric":
    case "remove_metric": {
      const { op: legacyOp, name, metric, at, ...changes } = op;
      return { op: legacyOp === "change_metric" ? "change_input" : "remove_input", input: metric ?? name, ...asInput({ ...changes, ...at ? { at_step: position(at) } : {} }) };
    }
  }
  return op;
}
var WorkflowOp = external_exports.preprocess(
  upgradeLegacyOp,
  external_exports.discriminatedUnion("op", [
    external_exports.object({ op: external_exports.literal("add_stage"), name: external_exports.string().min(1), purpose: external_exports.string().min(1), if: external_exports.string().min(1).optional(), after: StageRef.optional(), steps: external_exports.array(StepInput).min(1) }).strict(),
    external_exports.object({ op: external_exports.literal("change_stage"), stage: StageRef, name: external_exports.string().min(1).optional(), purpose: external_exports.string().min(1).optional(), if: ChangedCondition.optional() }).strict(),
    external_exports.object({ op: external_exports.literal("remove_stage"), stage: StageRef }).strict(),
    external_exports.object({ op: external_exports.literal("add_step"), stage: StageRef, after: Ref.optional(), step: StepInput }).strict(),
    external_exports.object({
      op: external_exports.literal("change_step"),
      step: Ref,
      name: external_exports.string().min(1).optional(),
      instruction: external_exports.string().min(1).optional(),
      gate: GateKind.optional(),
      rules: external_exports.array(external_exports.string()).optional(),
      report: external_exports.array(external_exports.string()).optional(),
      skippable: external_exports.union([SkipDecider, external_exports.literal("no")]).optional(),
      update: UpdateLevel.optional(),
      if: ChangedCondition.optional()
    }).strict(),
    external_exports.object({ op: external_exports.literal("remove_step"), step: Ref }).strict(),
    external_exports.object({ op: external_exports.literal("add_policy"), name: external_exports.string().regex(/^\S+$/), rules: external_exports.array(RuleInput) }).strict(),
    external_exports.object({ op: external_exports.literal("add_rule"), policy: external_exports.string().min(1), rule: RuleInput }).strict(),
    external_exports.object({ op: external_exports.literal("change_rule"), rule: Ref, text: external_exports.string().min(1).optional(), verified_by: external_exports.string().min(1).optional() }).strict(),
    external_exports.object({ op: external_exports.literal("remove_rule"), rule: Ref }).strict(),
    external_exports.object({ op: external_exports.literal("add_label"), label: NewLabel }).strict(),
    external_exports.object({ op: external_exports.literal("change_label"), label: Ref, name: NewLabel.shape.name.optional(), description: external_exports.string().min(1).optional() }).strict(),
    external_exports.object({ op: external_exports.literal("remove_label"), label: Ref }).strict(),
    // Ops on inputs, written before labels: converted to label ops where they are applied.
    external_exports.object({ op: external_exports.literal("add_input"), input: OldInput }).strict(),
    external_exports.object({ op: external_exports.literal("change_input"), input: Ref, options: external_exports.array(OldInputOption).min(2).optional(), set_at: Ref.optional(), by: external_exports.string().optional(), instruction: external_exports.string().min(1).optional() }).strict(),
    external_exports.object({ op: external_exports.literal("remove_input"), input: Ref }).strict(),
    external_exports.object({ op: external_exports.literal("add_tool_capture"), capture: NewToolCapture }).strict(),
    external_exports.object({ op: external_exports.literal("change_tool_capture"), capture: Ref, command: external_exports.string().min(1).optional(), keep: external_exports.string().min(1).optional() }).strict(),
    external_exports.object({ op: external_exports.literal("remove_tool_capture"), capture: Ref }).strict(),
    external_exports.object({ op: external_exports.literal("set_objective"), text: external_exports.string().min(1).optional(), measures: external_exports.array(external_exports.string().min(1)).min(1).optional() }).strict(),
    external_exports.object({ op: external_exports.literal("add_measure"), measure: JudgedMeasure }).strict(),
    external_exports.object({ op: external_exports.literal("change_measure"), measure: external_exports.string().min(1), definition: external_exports.string().min(1).optional(), show: external_exports.boolean().optional(), short: JudgedMeasure.shape.short.optional(), color: JudgedMeasure.shape.color.optional() }).strict(),
    external_exports.object({ op: external_exports.literal("remove_measure"), measure: external_exports.string().min(1) }).strict(),
    external_exports.object({ op: external_exports.literal("end_experiment"), id: external_exports.number().int().positive(), outcome: external_exports.enum(["kept", "rethought"]) }).strict(),
    // The project's own key format (issue #39): "" removes it.
    external_exports.object({ op: external_exports.literal("set_key_pattern"), pattern: external_exports.string() }).strict()
  ])
);
var InvalidChange = class extends Error {
};
var LEVEL_RANK = { patch: 0, minor: 1, major: 2 };
function levelOfOp(op) {
  switch (op.op) {
    case "add_stage":
    case "remove_stage":
    case "add_step":
    case "remove_step":
      return "major";
    case "change_step":
      return op.gate !== void 0 || op.rules !== void 0 || op.skippable !== void 0 || op.if !== void 0 ? "major" : "minor";
    case "change_stage":
      return op.if !== void 0 ? "major" : "minor";
    case "end_experiment":
    case "add_measure":
    case "change_measure":
    case "remove_measure":
    case "set_key_pattern":
      return "patch";
    default:
      return "minor";
  }
}
var changesWhatAgentDoes = (ops) => ops.some((op) => !["end_experiment", "add_measure", "change_measure", "remove_measure", "set_key_pattern"].includes(op.op));
function levelOfOps(ops) {
  const highest = ops.map(levelOfOp).reduce((level, opLevel) => LEVEL_RANK[opLevel] > LEVEL_RANK[level] ? opLevel : level, "patch");
  return changesWhatAgentDoes(ops) && highest === "patch" ? "minor" : highest;
}
var renumberStagesAndSteps = (workflow) => ({
  ...workflow,
  stages: workflow.stages.map((stage, stageIndex) => ({ ...stage, n: stageIndex + 1, steps: stage.steps.map((step, stepIndex) => ({ ...step, n: stepIndex + 1 })) }))
});
function resolveForChange(workflow, text, kind) {
  try {
    return resolveRef(workflow, text, { impliedKind: kind });
  } catch (error) {
    if (error instanceof InvalidReference) throw new InvalidChange(error.message);
    throw error;
  }
}
function requireStage(workflow, stageRef) {
  const { guid } = resolveForChange(workflow, stageRef, "stage");
  return workflow.stages.find((stage) => stage.guid === guid);
}
function requireStep(workflow, stepRef2) {
  const { guid } = resolveForChange(workflow, stepRef2, "step");
  for (const stage of workflow.stages) {
    const step = stage.steps.find((candidate) => candidate.guid === guid);
    if (step) return { stage, step };
  }
  throw new InvalidChange(`There is no work step ${stepRef2}.`);
}
function requireRule(workflow, ruleRef) {
  const { guid } = resolveForChange(workflow, ruleRef, "rule");
  const policy = workflow.policies.find((candidate) => candidate.rules.some((rule) => rule.guid === guid));
  return { policy, ruleIndex: policy.rules.findIndex((rule) => rule.guid === guid) };
}
function requireToolCapture(workflow, captureRef) {
  const { guid } = resolveForChange(workflow, captureRef, "capture");
  return workflow.tool_captures.find((capture) => capture.guid === guid);
}
function requireMeasure(workflow, name) {
  const measure = workflow.measures.find((candidate) => candidate.name === name);
  if (!measure) throw new InvalidChange(`The workflow defines no measure "${name}"; it defines ${workflow.measures.map((candidate) => `"${candidate.name}"`).join(", ") || "none"}.`);
  return measure;
}
function requireLabel(workflow, labelRef) {
  const name = parseRef(labelRef, "label").name;
  const label = workflow.labels.find((candidate) => candidate.name === name);
  if (!label) throw new InvalidChange(`The workflow lists no label "${name}"${workflow.labels.length ? `; its labels are ${workflow.labels.map((candidate) => candidate.name).join(", ")}` : ""}.`);
  return label;
}
function labelsOfInput(workflow, inputRef) {
  const name = parseRef(inputRef, "label").name;
  const labels = workflow.labels.filter((label) => (label.from_input?.name ?? label.name) === name);
  if (!labels.length) throw new InvalidChange(`The workflow has no input "${name}"; its labels are ${workflow.labels.map((label) => label.name).join(", ") || "none"}.`);
  return labels;
}
var labelConditionIn = (workflow, text) => isOldCondition(text) ? labelConditionOf(text, workflow.labels) : text;
function labelsOfItemInWords(state, item) {
  const reported = namedLabelsOf(state, item);
  return reported.length ? reported.map((label) => `${label.name} ${label.value}`).join(", ") : "none reported";
}
function setCondition(workflow, component, condition) {
  if (condition === void 0) return;
  if (condition.trim() === "") delete component.if;
  else component.if = labelConditionIn(workflow, condition);
}
var withoutUndefined = (fields) => Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== void 0));
var conditionsNaming = (workflow, name) => [
  ...workflow.stages.filter((stage) => stage.if && labelsOf(parseCondition(stage.if)).includes(name)).map((stage) => `stage ${stage.n}`),
  ...workflow.stages.flatMap((stage) => stage.steps.filter((step) => step.if && labelsOf(parseCondition(step.if)).includes(name)).map((step) => `step ${stage.n}.${step.n}`))
];
function renameInConditions(workflow, from, to) {
  for (const component of [...workflow.stages, ...workflow.stages.flatMap((stage) => stage.steps)]) {
    if (component.if) component.if = conditionText(renameLabel(parseCondition(component.if), from, to));
  }
}
var ruleRefsOf = (rules) => rules.map((ruleRef) => parseRef(ruleRef, "rule").name);
function applyWorkflowOps(current, ops, makeGuid = newGuid) {
  let workflow = structuredClone(current);
  const condition = (text) => text ? { if: labelConditionIn(workflow, text) } : {};
  const newStep = (step) => ({ guid: makeGuid(), n: 0, ...step, ...condition(step.if), rules: ruleRefsOf(step.rules) });
  for (const op of ops) {
    switch (op.op) {
      case "add_stage": {
        const insertAt = op.after === void 0 ? workflow.stages.length : op.after === "0" ? 0 : requireStage(workflow, op.after).n;
        workflow.stages.splice(insertAt, 0, { guid: makeGuid(), n: 0, name: op.name, purpose: op.purpose, ...condition(op.if), steps: op.steps.map(newStep) });
        break;
      }
      case "change_stage": {
        const { op: _op, stage: stageRef, if: condition2, ...stageChanges } = op;
        const stage = requireStage(workflow, stageRef);
        Object.assign(stage, withoutUndefined(stageChanges));
        setCondition(workflow, stage, condition2);
        break;
      }
      case "remove_stage": {
        const removed = requireStage(workflow, op.stage);
        workflow.stages = workflow.stages.filter((stage) => stage.guid !== removed.guid);
        break;
      }
      case "add_step": {
        const stage = requireStage(workflow, op.stage);
        let insertAt = stage.steps.length;
        if (op.after === "0") insertAt = 0;
        else if (op.after !== void 0) {
          const after = requireStep(workflow, op.after);
          if (after.stage.guid !== stage.guid) throw new InvalidChange(`Work step ${op.after} is not in stage ${stage.n}.`);
          insertAt = after.step.n;
        }
        stage.steps.splice(insertAt, 0, newStep(op.step));
        break;
      }
      case "change_step": {
        const { op: _op, step: stepRef2, ...stepChanges } = op;
        const { step } = requireStep(workflow, stepRef2);
        const { skippable, if: condition2, ...otherChanges } = stepChanges;
        Object.assign(step, withoutUndefined({ ...otherChanges, rules: stepChanges.rules && ruleRefsOf(stepChanges.rules) }));
        if (skippable === "no") delete step.skippable;
        else if (skippable !== void 0) step.skippable = skippable;
        setCondition(workflow, step, condition2);
        break;
      }
      case "remove_step": {
        const { stage, step: removed } = requireStep(workflow, op.step);
        stage.steps = stage.steps.filter((step) => step.guid !== removed.guid);
        break;
      }
      case "add_policy":
        if (workflow.policies.some((policy) => policy.name === op.name)) throw new InvalidChange(`Work policy "${op.name}" already exists; add rules to it.`);
        workflow.policies.push({ guid: makeGuid(), name: op.name, rules: op.rules.map((rule) => ({ guid: makeGuid(), ...rule })) });
        break;
      case "add_rule": {
        const policy = workflow.policies.find((candidate) => candidate.name === parseRef(op.policy, "policy").name);
        if (!policy) throw new InvalidChange(`There is no work policy "${op.policy}".`);
        if (policy.rules.some((rule) => rule.id === op.rule.id)) throw new InvalidChange(`Rule "${policy.name} ${op.rule.id}" already exists.`);
        policy.rules.push({ guid: makeGuid(), ...op.rule });
        break;
      }
      case "change_rule": {
        const { policy, ruleIndex } = requireRule(workflow, op.rule);
        const rule = policy.rules[ruleIndex];
        policy.rules[ruleIndex] = { ...rule, ...op.text ? { rule: op.text } : {}, ...op.verified_by ? { verified_by: op.verified_by } : {} };
        break;
      }
      case "remove_rule": {
        const { policy, ruleIndex } = requireRule(workflow, op.rule);
        policy.rules.splice(ruleIndex, 1);
        break;
      }
      case "add_label": {
        if (workflow.labels.some((label) => label.name === op.label.name)) throw new InvalidChange(`Label "${op.label.name}" already exists; change it instead.`);
        workflow.labels.push({ guid: makeGuid(), ...op.label });
        break;
      }
      case "change_label": {
        const label = requireLabel(workflow, op.label);
        if (op.name !== void 0 && op.name !== label.name) {
          if (workflow.labels.some((candidate) => candidate.name === op.name)) throw new InvalidChange(`Label "${op.name}" already exists.`);
          renameInConditions(workflow, label.name, op.name);
          label.name = op.name;
        }
        if (op.description !== void 0) label.description = op.description;
        break;
      }
      case "remove_label": {
        const removed = requireLabel(workflow, op.label);
        const naming = conditionsNaming(workflow, removed.name);
        if (naming.length) throw new InvalidChange(`Label "${removed.name}" is named in the if of ${naming.join(", ")}. Change those first.`);
        workflow.labels = workflow.labels.filter((label) => label.guid !== removed.guid);
        break;
      }
      case "add_input": {
        if (workflow.labels.some((label) => (label.from_input?.name ?? label.name) === op.input.name)) throw new InvalidChange(`Input "${op.input.name}" already exists; change it instead.`);
        const { set_at: _setAt, by: _by, ...input } = op.input;
        workflow.labels.push(...labelsOfInputs([{ guid: makeGuid(), ...input }], workflow.labels, workflow.labels));
        break;
      }
      case "change_input": {
        const labels = labelsOfInput(workflow, op.input);
        const origin = labels[0].from_input ?? { guid: labels[0].guid, name: labels[0].name };
        const yesNo = labels.length === 1 && labels[0].from_input?.option === void 0;
        const instruction = op.instruction ?? (yesNo ? labels[0].description : origin.instruction ?? "");
        const options = op.options ?? (yesNo ? [{ value: "yes", description: "yes" }, { value: "no", description: "no" }] : labels.map((label) => ({ value: label.from_input.option, description: label.from_input.option_description ?? label.description })));
        const others = workflow.labels.filter((label) => !labels.includes(label));
        const changed = labelsOfInputs([{ guid: origin.guid, name: origin.name, options, instruction }], workflow.labels, others).map((label) => {
          const before = labels.find((candidate) => candidate.guid === label.guid);
          return op.instruction === void 0 && op.options === void 0 && before ? before : label;
        });
        const at = workflow.labels.indexOf(labels[0]);
        workflow.labels = workflow.labels.filter((label) => !labels.includes(label));
        workflow.labels.splice(at, 0, ...changed);
        break;
      }
      case "remove_input": {
        const removed = new Set(labelsOfInput(workflow, op.input).map((label) => label.guid));
        workflow.labels = workflow.labels.filter((label) => !removed.has(label.guid));
        break;
      }
      case "add_tool_capture":
        if (workflow.tool_captures.some((capture) => capture.name === op.capture.name)) throw new InvalidChange(`Tool capture "${op.capture.name}" already exists; change it instead.`);
        workflow.tool_captures.push({ guid: makeGuid(), ...op.capture });
        break;
      case "change_tool_capture": {
        const { op: _op, capture: captureRef, ...captureChanges } = op;
        Object.assign(requireToolCapture(workflow, captureRef), withoutUndefined(captureChanges));
        break;
      }
      case "remove_tool_capture": {
        const removed = requireToolCapture(workflow, op.capture);
        workflow.tool_captures = workflow.tool_captures.filter((capture) => capture.guid !== removed.guid);
        break;
      }
      case "set_objective":
        workflow.objective = { text: op.text ?? workflow.objective.text, measures: op.measures ?? workflow.objective.measures };
        break;
      case "add_measure":
        if (workflow.measures.some((measure) => measure.name === op.measure.name)) throw new InvalidChange(`Measure "${op.measure.name}" already exists; change it instead.`);
        workflow.measures.push(op.measure);
        break;
      case "change_measure": {
        const { op: _op, measure: measureName, ...measureChanges } = op;
        Object.assign(requireMeasure(workflow, measureName), withoutUndefined(measureChanges));
        break;
      }
      case "remove_measure": {
        const removed = requireMeasure(workflow, op.measure);
        workflow.measures = workflow.measures.filter((measure) => measure !== removed);
        break;
      }
      case "set_key_pattern":
        if (op.pattern.trim() === "") delete workflow.key_pattern;
        else workflow.key_pattern = op.pattern.trim();
        break;
      case "end_experiment":
        workflow.experiments = workflow.experiments.filter((experiment) => experiment.id !== op.id);
        break;
    }
    workflow = renumberStagesAndSteps(workflow);
  }
  const parsed = WorkflowDocument.safeParse({ ...workflow, experiments: [], version: bumpVersion(current.version, levelOfOps(ops)) });
  if (!parsed.success) throw new InvalidChange(`The changed workflow is invalid: ${external_exports.prettifyError(parsed.error)}`);
  return parsed.data;
}
var stagedTitle = (changes) => changes.length === 1 ? changes[0].change : `${changes.length} changes`;
var WORKFLOW_OP_REFERENCE = `Operations. These fields are markdown: instruction, purpose, rule, text, verified_by, definition, and an option's description; start an instruction and a rule with one sentence that sums it up. Names, references, values and conditions are plain. They name what they change by reference: a stage by its number ("1"), a step by "<stage>.<step>" ("1.2"), a rule by "<policy> <rule id>" ("pr 1.1"), a work item label by its name. Stages and steps are renumbered after each operation; refer to them as they are after the previous operation.
{"op":"add_stage","name":"build","purpose":"<what the stage achieves>","after":"1","steps":[{"name":"write the tests first","instruction":"<the work to do in this step, as an order to Agent>","gate":"self","rules":["test 1.1"],"report":["test result"]}]}   (after: the stage it follows, "0" to put it first; omit to append)
{"op":"change_stage","stage":"1","purpose":"..."}   (any of name, purpose, if ("" removes it))
{"op":"remove_stage","stage":"2"}
{"op":"add_step","stage":"1","after":"1.1","step":{"name":"...","instruction":"...","gate":"self|drillmaster|owner","rules":["<policy> <rule id>"],"report":["..."],"skippable":"self|drillmaster|owner","update":"patch|minor|major|none","if":"bug"}}   (after: the step it follows, "0" to put it first; omit to append. skippable, update and if are optional, see below)
{"op":"change_step","step":"1.2","gate":"drillmaster"}   (any of name, instruction, gate, rules, report, skippable ("no" makes it unskippable), update, if ("" removes it))
A stage's or step's if makes it apply only to some work items, by their labels: label names joined with and, or, not and parentheses, "bug", "not bug", "bug or chore", "ui and not build". A name is the value Agent reported for the label, true or false. Drillmaster skips it, saying why, for a work item it doesn't apply to; while it can't be told because a label is not reported, the work item waits for it. Use it for work only some work items need (a failing test first for a bug, a spec for a feature); use skippable when only the work can tell.
A step's skippable says who decides that a work item can skip it (for example a step not every kind of work item needs); leave it out for a step every work item must do.
A step's update lets an open work item move to the latest workflow version before the step starts, when the latest differs by at least that level; the item keeps the steps it did that are unchanged, and resumes at the first that changed. Put it on the first step of a stage that is done in a later session (for example the first build step), so work captured earlier runs on the current workflow. Leave it out (none) elsewhere.
{"op":"remove_step","step":"1.2"}
{"op":"add_policy","name":"pr","rules":[{"id":"1.1","rule":"the PR says what it changes","verified_by":"reading the PR description"}]}
{"op":"add_rule","policy":"pr","rule":{"id":"1.2","rule":"...","verified_by":"..."}}
{"op":"change_rule","rule":"pr 1.1","text":"...","verified_by":"..."}   (any of text, verified_by)
{"op":"remove_rule","rule":"pr 1.1"}
{"op":"add_label","label":{"name":"bug","description":"<when the label is true>"}}   (Agent reports every label, true or false, with the call that moves the work item, and Drillmaster checks it)
{"op":"change_label","label":"bug","description":"..."}   (any of name, description; a new name is written into every if that names the label)
{"op":"remove_label","label":"bug"}   (refused while an if names it)
{"op":"add_tool_capture","capture":{"name":"tests","command":"npm (run )?test","keep":"|~ \`^# (tests|pass|fail) \` | pattern \`# <what> <count>\`"}}   (what the trace of a Bash or PowerShell call keeps of a matching command's output, instead of its last 20 lines: command is a regular expression found anywhere in the command line (Agent often runs "cd <folder> && npm test", so don't anchor it with ^), keep a pipeline in LogQL's syntax (https://grafana.com/docs/loki/latest/logql/): line filters |= != |~ !~, | json, | logfmt, | pattern, | regexp, field filters like | count > 0, and | line_format. Add one when a gate's claim about a command's output could not be checked)
{"op":"change_tool_capture","capture":"tests","keep":"..."}   (any of command, keep)
{"op":"remove_tool_capture","capture":"tests"}
{"op":"set_objective","text":"...","measures":["gate_rejections_per_item","policy friction"]}   (measures: ones Drillmaster counts, and ones the workflow defines)
{"op":"add_measure","measure":{"name":"policy friction","short":"PF","color":"orange|rose|violet|sky","definition":"<what counts as one occurrence: something that should not happen>","show":true}}   (Drillmaster judges a defined measure on each work item delivered from then on, placing each occurrence at the step that should have caught it; show puts it on the viewer's pages. It is never judged on work items delivered before, so each version's scoreboard shows it only from then on)
{"op":"change_measure","measure":"policy friction","definition":"..."}   (any of definition, show, short, color; work items judged before keep their judgement)
{"op":"remove_measure","measure":"policy friction"}   (not while the objective uses it)
{"op":"set_key_pattern","pattern":"KEE-\\\\d+"}   (the project's own key format: a new work item's key must match the pattern whole, case kept, instead of the built-in formats (a tracker key such as KEE-2132, a GitHub issue #12, or owner/repo#12); "" removes it. Keys of work items already started stay. A patch)`;
function deliveredSinceLastRetro(state, events) {
  const lastRetroAt = state.latestRetroId ? state.retros[state.latestRetroId].at : "";
  return measureDeliveredItems(events).filter((item) => item.delivered_at > lastRetroAt);
}
function retrospectiveDue(state, events) {
  if (!state.workflow) return null;
  const sinceLast = deliveredSinceLastRetro(state, events).length;
  return sinceLast >= BASELINE_WINDOW ? `${sinceLast} work items were delivered since the last retrospective` : null;
}
function buildStageReviewPrompt(state, events, staged, after, tools) {
  const workflow = state.workflow;
  const scoreboard = scoreboardOf(events, workflow.version);
  const openItems = Object.values(state.workItems).filter((item) => item.status === "active");
  return [
    "You are Drillmaster. Owner and Agent staged the changes below to the workflow, in a dialogue, and Agent hands them in for Owner's approval. They apply together as one workflow version.",
    "Review them before Owner decides. Say plainly what you see wrong or missing: a change that doesn't do what its purpose says, a rule that doesn't say how it is verified, a work gate without the rules it should check, a step without an instruction written as an order to Agent, a change that works against another. Each change also says what it means for open work items: redo (they go back through the steps it touched) or go through (they keep the steps they passed). Say where that looks wrong. Name the open work items a change will make wait for an input they don't have. You only inform: Owner decides, and Agent changes the staged change if Owner wants.",
    "",
    "The staged changes, in order:",
    ...staged.changes.map((change, index) => `${index + 1}. ${change.change} (${change.open_items === "go_through" ? "go through" : "redo"}): ${change.purpose || "no purpose given"}
   ${JSON.stringify(change.ops)}`),
    ...staged.note ? ["", `Owner's note on the version: what Owner expects from it, or what to watch: ${staged.note}`] : [],
    "",
    "Drillmaster's tools, and what each accepts (the workflow works within these; it can't change them):",
    ...tools.map((tool) => `- ${tool.name}: ${tool.description.replace(/\n/g, " ")}`),
    "",
    `Current workflow (version ${workflow.version}):`,
    workflowForReading(workflow),
    "",
    `The workflow after the staged changes (version ${after.version}):`,
    workflowForReading(after),
    "",
    "Open work items:",
    ...openItems.length ? openItems.map((item) => `- ${item.work_item_id} (${item.issue}) on workflow ${item.workflow_version}, at ${item.stage === null ? "the end" : `step ${item.stage}.${item.step}`}, labels: ${labelsOfItemInWords(state, item)}`) : ["- none"],
    "",
    `How the current version does so far (Owner's objective: "${workflow.objective.text}"):`,
    ...scoreboard ? scoreboardLines(scoreboard) : ["- no scoreboard"],
    "",
    "Answer with JSON only:",
    '{"review":"<what you see wrong or missing, and the open work items that will wait for an input; "Nothing to add." if nothing>"}'
  ].join("\n");
}
function readStageReviewAnswer(answer) {
  const reviewAnswer = typeof answer === "string" ? extractFirstJsonObject(answer) : answer;
  if (!reviewAnswer || typeof reviewAnswer.review !== "string") throw new InvalidAnswer(`Drillmaster's review has no review: ${JSON.stringify(answer).slice(0, MAX_ANSWER_IN_ERROR)}`);
  return { review: reviewAnswer.review.trim() || "Nothing to add." };
}
function buildMeasuresPrompt(item, workflow, events) {
  const startRecords = new Set(labelRecordsOf(events, item.work_item_id).filter((record2) => !record2.work_item_id));
  const itemEvents = events.filter((event) => startRecords.has(event) || "work_item_id" in event && event.work_item_id === item.work_item_id && !isTokenRecord(event));
  const stepLines = workflow.stages.flatMap((stage) => stage.steps.map((step) => `- ${stage.n}.${step.n} ${step.name}: ${step.instruction.replace(/\n/g, " ")}`));
  return [
    `You are Drillmaster. Work item ${item.work_item_id} (${item.issue}) is delivered. Judge the workflow's measures on it: what Agent did (the work traces), what it reported, the verdicts, and what Owner had to say or correct.`,
    "",
    "Everything recorded for the work item, oldest first:",
    ...itemEvents.map(eventLine).slice(-MAX_EVENTS_IN_MEASURES_PROMPT),
    ...ownerKeyLines(ownerKeyCandidatesOf(events, item.work_item_id)),
    "",
    `The steps of the workflow it ran on (version ${workflow.version}):`,
    ...stepLines.length ? stepLines : ["- none"],
    "",
    ...measuresToJudge(workflow),
    "",
    "Answer with JSON only:",
    `{${MEASURED_ANSWER_EXAMPLE}}`
  ].join("\n");
}
function readMeasuresAnswer(answer, workflow, itemEventIds) {
  const parsed = typeof answer === "string" ? extractFirstJsonObject(answer) : answer;
  const measured = readMeasuredAnswer(workflow, itemEventIds, parsed?.measured);
  if (!measured) throw new InvalidAnswer(`Drillmaster's judgement of the measures is unreadable: ${JSON.stringify(answer).slice(0, MAX_ANSWER_IN_ERROR)}`);
  return measured;
}
var MAX_QUOTED_KEY_WORDS = 1e3;
var quoted = (text) => JSON.stringify(text.length > MAX_QUOTED_KEY_WORDS ? `${text.slice(0, MAX_QUOTED_KEY_WORDS)}...` : text);
function ownerKeyLines(candidates) {
  if (!candidates.length) return [];
  return [
    "",
    "Where Owner may have supplied the work item's key: a work item starts and resumes only by its ticket's key, and when Agent has none it creates the ticket or asks Owner for the key. A key Owner supplies in chat counts toward a measure that counts Owner's friction when Agent had asked Owner for the key, at start and at resume alike; whether Agent asked, you decide from Agent's own words below. Owner naming the key unasked, as part of the request, is no friction.",
    ...candidates.map((candidate) => {
      const said = candidate.kind === "chat" ? `Owner said in chat: ${quoted(candidate.event.prompt ?? "")}` : `Owner answered in AskUserQuestion: ${quoted((candidate.event.answers ?? []).map((answer) => `${answer.question} ${answer.answer}${answer.notes ? ` (${answer.notes})` : ""}`).join("; "))}`;
      const questions = (candidate.asked_in?.asked ?? candidate.event.asked ?? []).map((question) => question.question).join("; ");
      const asked = candidate.kind === "answer" ? `Agent's question: ${quoted(questions || candidate.asked_in?.input || "")}` : candidate.asked_in ? `Agent's message before it: ${quoted(candidate.asked_in.agent_message ?? "")}` : "No message of Agent before it was traced.";
      return `- ${candidate.event.id}, right before the work item's ${candidate.take_up}: ${said}. ${asked}`;
    })
  ];
}
var toRetroView = (event, noted) => ({
  retro_id: event.retro_id,
  at: event.at,
  work_items: event.work_items,
  summary: event.summary ?? "",
  ...noted ? { analysis: noted.analysis, proposals: noted.proposals } : {}
});

// src/core/stage.ts
var parseOps = (ops) => external_exports.array(WorkflowOp).min(1).parse(ops);
var guidsOf = (change) => {
  let count2 = 0;
  return () => guidFromSeed(`${change.added_by}#${count2++}`);
};
var stepsOf2 = (workflow) => workflow.stages.flatMap((stage) => stage.steps.map((step) => step.guid));
function partsOf(workflow) {
  const parts = /* @__PURE__ */ new Map();
  for (const stage of workflow.stages) {
    const { steps, n: _n, ...rest } = stage;
    parts.set(stage.guid, canonicalJson(rest));
    for (const step of steps) {
      const { n: _stepN, ...stepRest } = step;
      parts.set(step.guid, canonicalJson(stepRest));
    }
  }
  for (const policy of workflow.policies) for (const rule of policy.rules) parts.set(rule.guid, canonicalJson({ policy: policy.name, ...rule }));
  for (const label of workflow.labels) parts.set(label.guid, canonicalJson(label));
  for (const capture of workflow.tool_captures) parts.set(capture.guid, canonicalJson(capture));
  if (workflow.key_pattern !== void 0) parts.set(KEY_PATTERN_PART, canonicalJson(workflow.key_pattern));
  return parts;
}
var KEY_PATTERN_PART = "key_pattern";
function effectOf(before, after) {
  const partsBefore = partsOf(before);
  const partsAfter = partsOf(after);
  const touched = [.../* @__PURE__ */ new Set([...partsBefore.keys(), ...partsAfter.keys()])].filter((guid) => partsBefore.get(guid) !== partsAfter.get(guid)).sort();
  const steps = [.../* @__PURE__ */ new Set([...stepsOf2(before), ...stepsOf2(after)])].filter((guid) => !stepUnchanged(before, after, guid)).sort();
  return { touched, steps };
}
function applyStagedChanges(base, changes) {
  let workflow = base;
  const effects = [];
  const allOps = [];
  for (const [index, change] of changes.entries()) {
    let ops;
    try {
      ops = parseOps(change.ops);
      const after = { ...applyWorkflowOps(workflow, ops, guidsOf(change)), version: base.version };
      effects.push(effectOf(workflow, after));
      workflow = after;
    } catch (error) {
      const why = error instanceof external_exports.ZodError ? external_exports.prettifyError(error) : error.message;
      throw new InvalidChange(`Change ${index + 1} ("${change.change}") doesn't apply: ${why}`);
    }
    allOps.push(...ops);
  }
  const level = levelOfOps(allOps);
  return { workflow: { ...workflow, version: allOps.length ? bumpVersion(base.version, level) : base.version }, level, effects };
}
function checkEdit(base, before, after, checkFrom) {
  const result = applyStagedChanges(base, after);
  if (!before.length) return result;
  const earlier = applyStagedChanges(base, before);
  const effectByAdd = new Map(before.map((change, index) => [change.added_by, earlier.effects[index]]));
  const drifted = after.map((change, index) => ({ change, index, effect: result.effects[index] })).filter(({ index }) => index >= checkFrom).filter(({ change, effect }) => {
    const was = effectByAdd.get(change.added_by);
    return was && was.touched.join() !== effect.touched.join();
  });
  if (drifted.length) {
    throw new InvalidChange(
      `This edit makes ${drifted.map(({ index, change }) => `change ${index + 1} ("${change.change}")`).join(", ")} touch other stages, steps or rules than before: their references are numbers, and this edit moves what they point at. Patch them first, or make this edit last.`
    );
  }
  return result;
}
function goThroughSteps(changes, effects) {
  const redone = new Set(effects.flatMap((effect, index) => changes[index].open_items === "redo" ? effect.steps : []));
  return [...new Set(effects.flatMap((effect, index) => changes[index].open_items === "go_through" ? effect.steps : []))].filter((guid) => !redone.has(guid)).sort();
}
function stagedAskEffect(state) {
  const ask = state.stageAsk;
  if (!ask || !state.workflow) return [];
  const base = findVersion(state, state.staged?.base_version ?? ask.on_version) ?? state.workflow;
  const changes = state.staged?.changes ?? [];
  const edit = ask.staging;
  const asked = edit.action === "add" ? [...changes, { change: edit.change ?? "", purpose: edit.purpose ?? "", ops: edit.ops ?? [], open_items: edit.open_items ?? "redo", added_by: ask.event }] : edit.action === "remove" ? changes.filter((_change, index) => index !== (edit.n ?? 0) - 1) : changes.map((change, index) => index === (edit.n ?? 0) - 1 ? { ...change, ...edit.ops ? { ops: edit.ops } : {} } : change);
  try {
    const before = changes.length ? applyStagedChanges(base, changes).workflow : base;
    const after = applyStagedChanges(base, asked).workflow;
    const edits = workflowEdits(before, after).map((edited) => `${edited.what} ${edited.ref}${edited.name ? ` "${edited.name}"` : ""}${edited.was ? ` (was ${edited.was})` : ""}`);
    return edits.length ? edits : ["changes no stage, step or rule (only the objective, labels or captures, or the words about it)"];
  } catch (error) {
    return { error: error.message };
  }
}
function placedParts(workflow) {
  const parts = /* @__PURE__ */ new Map();
  workflow.stages.forEach((stage, stageIndex) => {
    const { steps, n: _n, ...rest } = stage;
    parts.set(stage.guid, { ...rest, after: workflow.stages[stageIndex - 1]?.guid ?? null });
    steps.forEach((step, stepIndex) => {
      const { n: _stepN, ...stepRest } = step;
      parts.set(step.guid, { ...stepRest, in: stage.guid, after: steps[stepIndex - 1]?.guid ?? null });
    });
  });
  for (const policy of workflow.policies) for (const rule of policy.rules) parts.set(rule.guid, { policy: policy.name, ...rule });
  for (const label of workflow.labels) parts.set(label.guid, { ...label });
  for (const capture of workflow.tool_captures) parts.set(capture.guid, { ...capture });
  parts.set("objective", { objective: workflow.objective });
  if (workflow.key_pattern !== void 0) parts.set(KEY_PATTERN_PART, { key_pattern: workflow.key_pattern });
  for (const measure of workflow.measures ?? []) parts.set(`measure ${typeof measure === "string" ? measure : measure.name}`, typeof measure === "string" ? { measure } : { ...measure });
  return parts;
}
var PLACE_KEYS = /* @__PURE__ */ new Set(["in", "after"]);
function whatChangeDid(before, after) {
  const partsBefore = placedParts(before);
  const partsAfter = placedParts(after);
  const did = {};
  for (const key of /* @__PURE__ */ new Set([...partsBefore.keys(), ...partsAfter.keys()])) {
    const was = partsBefore.get(key);
    const is = partsAfter.get(key);
    if (!was) did[key] = { added: is };
    else if (!is) did[key] = { removed: true };
    else {
      const fields = {};
      for (const field of /* @__PURE__ */ new Set([...Object.keys(was), ...Object.keys(is)])) {
        if (PLACE_KEYS.has(field) || canonicalJson(was[field] ?? null) === canonicalJson(is[field] ?? null)) continue;
        const [from, to] = [was[field], is[field]];
        if (Array.isArray(from) && Array.isArray(to)) {
          const fromItems = new Set(from.map((item) => canonicalJson(item)));
          const toItems = new Set(to.map((item) => canonicalJson(item)));
          fields[field] = { added: [...toItems].filter((item) => !fromItems.has(item)).sort(), removed: [...fromItems].filter((item) => !toItems.has(item)).sort() };
        } else fields[field] = { set: to ?? null };
      }
      if (Object.keys(fields).length) did[key] = { changed: fields };
    }
  }
  return did;
}
function checkRebase(oldBase, oldChanges, newBase, newChanges) {
  const result = applyStagedChanges(newBase, newChanges);
  const didEach = (base, changes) => {
    let workflow = base;
    return changes.map((change) => {
      const ops = parseOps(change.ops);
      const next = { ...applyWorkflowOps(workflow, ops, guidsOf(change)), version: base.version };
      const did = { did: canonicalJson(whatChangeDid(workflow, next)), level: levelOfOps(ops) };
      workflow = next;
      return did;
    });
  };
  const was = didEach(oldBase, oldChanges);
  const is = didEach(newBase, newChanges);
  const differ = newChanges.map((change, index) => ({ change, index })).filter(({ index }) => was[index].did !== is[index].did || was[index].level !== is[index].level);
  if (differ.length) {
    throw new InvalidChange(
      `Not rebased: on workflow ${newBase.version}, ${differ.map(({ index, change }) => `change ${index + 1} ("${change.change}")`).join(", ")} would do something else than it did on ${oldBase.version}. A rebase only moves references. Take ${differ.length === 1 ? "that change" : "those changes"} out and add ${differ.length === 1 ? "it" : "them"} again on the new workflow, each with Owner's yes (workflow_stage remove, rebase, then add).`
    );
  }
  return result;
}
function handInVersion(state) {
  const staged = state.staged;
  if (!staged?.hand_in) return void 0;
  if (staged.hand_in.version) return staged.hand_in.version;
  const base = findVersion(state, staged.base_version) ?? state.workflow;
  if (!base) return void 0;
  try {
    return applyStagedChanges(base, staged.changes).workflow.version;
  } catch {
    return void 0;
  }
}
function handInName(state) {
  const n = state.staged?.hand_in?.n;
  const version = handInVersion(state);
  return version ? `workflow ${version} (hand-in ${n})` : `hand-in ${n}`;
}
function namesVersion(words2, version) {
  return new RegExp(`(?<![\\d.])${version.replace(/\./g, "\\.")}(?!\\.?\\d)`).test(words2);
}

// src/core/questions.ts
var MAX_QUOTED_ANSWER_LENGTH = 300;
function stagedEditOf(call) {
  if (call.action !== "patch") return call;
  return { action: "amend", n: call.n, ...call.patch };
}
function callOfEdit(edit) {
  const { action, n, ...fields } = edit;
  if (action === "amend") return { edit: "patch", n, patch: fields };
  return { edit: action, ...n !== void 0 ? { n } : {}, ...fields };
}
function stagedEditKey(edit) {
  let hash = 2166136261;
  for (const char of JSON.stringify(edit)) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  return `${edit.action}${"n" in edit ? `-${edit.n}` : ""}-${hash.toString(16).padStart(8, "0")}`;
}
var MAX_EDIT_OPS_LENGTH = 1e4;
function stagedEditWords(state, edit) {
  const named = "n" in edit ? state.staged?.changes[edit.n - 1]?.change : void 0;
  if (edit.action === "add") return `change the Drillmaster workflow: ${edit.change}`;
  if (edit.action === "remove") return `take the staged change "${named ?? `number ${edit.n}`}" out again`;
  const parts = [
    ...edit.change !== void 0 && edit.change !== named ? [`its line to "${edit.change}"`] : [],
    ...edit.purpose !== void 0 ? [`its purpose to "${edit.purpose}"`] : [],
    ...edit.ops !== void 0 ? [`its workflow operations, to the ones below`] : [],
    ...edit.open_items !== void 0 ? [`what it means for open work items to ${edit.open_items === "go_through" ? "go through" : "redo"}`] : []
  ];
  return `change the staged change "${named ?? `number ${edit.n}`}": ${parts.join(", ") || "nothing"}`;
}
function stagedEditQuestion(state, edit) {
  if (!state.workflow) return void 0;
  const words2 = stagedEditWords(state, edit);
  const ops = "ops" in edit && edit.ops ? JSON.stringify(edit.ops) : "";
  return {
    kind: "staged_edit",
    edit: stagedEditKey(edit),
    staging: edit,
    on_version: state.staged?.base_version ?? state.workflow.version,
    question: `Did Owner ask to ${words2}, or say yes when Agent asked whether to? Accepted only when Owner's own words ask for, or agree to, this change to the workflow itself: its stages, steps, gates, policies, rules or labels. Words about staging, adding or committing files or code (git) are not about the workflow: leave it undecided. Owner need not say "Drillmaster": "change the workflow" counts. Rejected only when Owner said no to this edit; when Owner just did not ask for it, leave it undecided and say so.`,
    header: "Stage it",
    decides_on: [
      `## The edit: ${words2}`,
      ..."purpose" in edit && edit.purpose ? ["", `Its purpose: ${edit.purpose}`] : [],
      ..."open_items" in edit && edit.open_items ? [`Open work items: ${edit.open_items === "go_through" ? "go through" : "redo"}`] : [],
      ...ops ? ["", "## Its workflow operations, whole", ops] : []
    ].join("\n")
  };
}
var bulletsOr = (lines, none) => lines.length ? lines.map((line) => `- ${line}`) : [`- ${none}`];
function ownerGatePreview(workflow, item, stage, stepNumber, report) {
  const step = stepAt(workflow, stage, stepNumber);
  const rules = (step?.rules ?? []).map((ruleRef) => {
    const rule = findRule(workflow, ruleRef);
    return rule ? `${ruleRef}: ${rule.rule} (verified by ${rule.verified_by})` : ruleRef;
  });
  return [
    `## ${item.issue}: step ${stage}.${stepNumber} "${step?.name ?? ""}"`,
    ...item.description ? ["", item.description] : [],
    "",
    "## What Agent reports",
    report.trim() || "Nothing.",
    "",
    "## Assumptions Agent made",
    ...bulletsOr(item.assumptions.map((assumption) => assumption.text), "none"),
    "",
    "## The rules it must meet",
    ...bulletsOr(rules, "none: judge it by what you want")
  ].join("\n");
}
function ownerGateQuestion(state, item) {
  const gate = item.pending_gate;
  if (gate?.gate !== "owner") return void 0;
  const workflow = workflowOfWorkItem(state, item);
  const step = stepAt(workflow, gate.stage, gate.step);
  return {
    kind: "owner_gate",
    work_item_id: item.work_item_id,
    stage: gate.stage,
    step: gate.step,
    question: `Owner gate of ${item.work_item_id} (${item.issue}), step ${gate.stage}.${gate.step} "${step?.name ?? ""}": is this what Owner wants?`,
    header: "Owner gate",
    decides_on: ownerGatePreview(workflow, item, gate.stage, gate.step, gate.text)
  };
}
var MAX_QUOTED_JUSTIFICATION_LENGTH = 200;
function stepSkipQuestion(state, item) {
  const skip = item.pending_skip;
  if (skip?.decided_by !== "owner") return void 0;
  const step = stepAt(workflowOfWorkItem(state, item), skip.stage, skip.step);
  const decidesOn = [
    `## ${item.issue}: skip step ${skip.stage}.${skip.step} "${step?.name ?? ""}"?`,
    "",
    "## Why Agent wants to skip it",
    skip.why,
    "",
    "## What the step asks for",
    step?.instruction || "No instruction."
  ].join("\n");
  return {
    kind: "step_skip",
    work_item_id: item.work_item_id,
    stage: skip.stage,
    step: skip.step,
    step_name: step?.name ?? "",
    question: `Skip step ${skip.stage}.${skip.step} "${step?.name ?? ""}" of ${item.work_item_id} (${item.issue})? Agent says: ${quote(skip.why, MAX_QUOTED_JUSTIFICATION_LENGTH)}`,
    header: "Skip step",
    decides_on: decidesOn
  };
}
function stagedChangeQuestion(state) {
  const handIn = state.staged?.hand_in;
  if (!state.staged || !handIn || handIn.decided) return void 0;
  const version = handInVersion(state);
  const names = version ? `workflow ${version} or hand-in ${handIn.n}` : `hand-in ${handIn.n}`;
  return {
    kind: "staged_change",
    hand_in: handIn.n,
    question: `Hand-in ${handIn.n} of the staged change${version ? `, which makes workflow ${version}` : ""}: ${state.staged.changes.length} change${state.staged.changes.length === 1 ? "" : "s"} to the workflow, applied together as one version. Does Owner approve ${handInName(state)}? Owner's yes counts only when it names ${names}; a no or a change request sends it back.`,
    header: version ? `Workflow ${version}` : `Hand-in ${handIn.n}`,
    decides_on: stagedPreview(state.staged, handIn, version)
  };
}
function stagedDropQuestion(state) {
  if (!state.staged) return void 0;
  return {
    kind: "staged_drop",
    edit: state.staged.last_edit.event,
    question: `Did Owner say to drop the staged change, all ${state.staged.changes.length} of its changes, throwing it away? Accepted only when Owner said to drop or discard the staged change itself; a no, or a change to one of its changes, is rejected.`,
    header: "Drop",
    decides_on: stagedPreview(state.staged, null)
  };
}
function itemAbandonQuestion(state, args) {
  const item = state.workItems[args.work_item_id];
  if (!item || item.status !== "active") return void 0;
  const names = [item.key, item.work_item_id, item.title ? `"${item.title}"` : void 0].filter(Boolean).join(", ");
  return {
    kind: "item_abandon",
    ...args,
    question: [
      `Did Owner say to abandon work item ${item.issue} (${item.work_item_id}), so it ends early without being delivered?`,
      "Accepted when Owner said to abandon, drop, close out or stop that work item, whatever Agent's reason says; a no, a pause, or a change to the work is rejected.",
      "Don't weigh Agent's reason or whether abandoning is wise: it is Owner's call, and the reason is shown only so you know which work this is.",
      `A line said in a session on this work item may mean it without naming it ("drop it"). A line said in any other session counts only when it shows it means this item: it names it (${names}), or it answers Agent's question just before it that named the item. A "drop it" that shows no item may be about another item or the staged change.`
    ].join(" "),
    header: "Abandon",
    decides_on: [`Work item ${item.work_item_id}${item.key ? ` ${item.key}` : ""}${item.title ? ` "${item.title}"` : ""}, ${whereItemIs(item)}.`, "", "Agent's reason:", args.why].join("\n")
  };
}
function stagedPreview(staged, handIn, version) {
  return [
    `## The changes (${staged.changes.length})${version ? `, making workflow ${version}` : ""}`,
    ...staged.changes.map((change, index) => `${index + 1}. ${change.change}: ${change.purpose || "no purpose given"} (open work items: ${change.open_items === "go_through" ? "go through" : "redo"})`),
    ...staged.note ? ["", "## Your note", staged.note] : [],
    ...handIn ? ["", "## Drillmaster's review", handIn.review || "Nothing to add."] : []
  ].join("\n");
}
function pendingOwnerQuestions(state) {
  const items = Object.values(state.workItems);
  return [
    ...items.flatMap((item) => ownerGateQuestion(state, item) ?? []),
    ...items.flatMap((item) => stepSkipQuestion(state, item) ?? []),
    ...[stagedChangeQuestion(state)].filter((question) => question !== void 0),
    ...[stageAskQuestion(state)].filter((question) => question !== void 0)
  ];
}
function stageAskQuestion(state) {
  const ask = state.stageAsk;
  if (!ask) return void 0;
  const question = stagedEditQuestion(state, ask.staging);
  return question?.kind === "staged_edit" ? { ...question, on_version: ask.on_version, header: "Agent asks to stage" } : void 0;
}
var quote = (text, maxLength = MAX_QUOTED_ANSWER_LENGTH) => text.length > maxLength ? `${text.slice(0, maxLength)}...` : text;
var decidedVia = (chat) => ({ via: "chat", owner_words: chat.owner_words });
var chatWhy = (chat) => `Owner ${chat.decision} in chat: "${quote(chat.quote)}"`;
var inChat = (chat) => ` in chat ("${quote(chat.quote)}")`;
function decideOwnerQuestion(state, question, chat) {
  const accepted = chat.decision === "accepted";
  switch (question.kind) {
    case "owner_gate": {
      const item = state.workItems[question.work_item_id];
      const workflow = workflowOfWorkItem(state, item);
      const passed = accepted ? nextPosition(workflow, question.stage, question.step) : { next: { stage: question.stage, step: question.step }, done: false };
      const moved = accepted ? moveOn(state, item, workflow, passed, { doneNow: [stepGuidAt(workflow, question.stage, question.step)] }) : void 0;
      const rules = stepAt(workflow, question.stage, question.step)?.rules ?? [];
      const stepLabel3 = `step ${question.stage}.${question.step}`;
      return {
        events: [
          {
            type: "gate_verdict",
            work_item_id: question.work_item_id,
            ...atStep(workflow, question.stage, question.step),
            accepted,
            by: "owner",
            ...decidedVia(chat),
            why: chatWhy(chat),
            rule: rules.length ? rules.join(", ") : null,
            ...passed
          },
          ...moved?.events ?? []
        ],
        lines: [
          moved ? `Owner approved the Owner gate of ${stepLabel3}${inChat(chat)}. ${moved.update ? `${updateLine(describeUpdate(moved.update))} ` : ""}${nextLine(describeMove(moved), item)}` : `Owner rejected the Owner gate of ${stepLabel3} in chat: "${quote(chat.quote)}". Do what Owner asks, and hand the gate in again.`
        ]
      };
    }
    case "staged_change":
      return {
        events: [{ type: "stage_decided", base: state.latestStagingEvent, hand_in: question.hand_in, approved: accepted, by: "owner", via: "chat", quote: chat.quote, owner_words: chat.owner_words }],
        lines: [
          accepted ? `Owner approved ${handInName(state)}${inChat(chat)}. Apply it: workflow_stage({action: "apply"}).` : `Owner sent ${handInName(state)} back in chat: "${quote(chat.quote)}". Talk it through with Owner: stage what Owner asks (/drillmaster:stage-workflow-change), then run /drillmaster:commit-workflow-changes again.`
        ]
      };
    case "item_abandon": {
      if (!accepted) return { events: [], lines: [] };
      const item = state.workItems[question.work_item_id];
      return {
        events: [
          { type: "work_item_abandoned", work_item_id: item.work_item_id, why: question.why, quote: chat.quote, owner_words: chat.owner_words, stage: item.stage, step: item.step },
          { type: "post_mortem_written", work_item_id: item.work_item_id, author: "agent", ...question.post_mortem }
        ],
        lines: [`Owner had work item ${item.issue} abandoned${inChat(chat)}. It is closed, with your post mortem.`]
      };
    }
    case "staged_drop":
      return accepted ? { events: [{ type: "stage_dropped", base: state.latestStagingEvent, quote: chat.quote, owner_words: chat.owner_words }], lines: [`Owner had the staged change dropped${inChat(chat)}. Nothing is staged now.`] } : { events: [], lines: [] };
    case "staged_edit": {
      const { action, ...edit } = question.staging;
      return accepted ? {
        events: [
          {
            type: "change_staged",
            base: state.latestStagingEvent,
            edit: action,
            ...edit,
            on_version: question.on_version,
            owner_words: chat.owner_words,
            quote: chat.quote,
            key: question.edit,
            ...chat.quote_at !== void 0 ? { quote_at: chat.quote_at } : {},
            ...chat.words_used ? { words_used: chat.words_used } : {}
          }
        ],
        lines: [
          `Owner agreed to ${stagedEditWords(state, question.staging)}${inChat(chat)}. ${action === "remove" ? "The change is taken out." : "It is staged."}${state.staged?.hand_in ? ` Hand-in ${state.staged.hand_in.n} is withdrawn: hand it in again when Owner is happy with it.` : ""}`
        ]
      } : {
        // A no ends Agent's waiting question, when this is it.
        events: state.stageAsk?.key === question.edit ? [{ type: "stage_ask_answered", ask: state.stageAsk.event, quote: chat.quote, owner_words: chat.owner_words }] : [],
        lines: [`Owner said no to it in chat: "${quote(chat.quote)}". It is not staged.`]
      };
    }
    case "step_skip": {
      const item = state.workItems[question.work_item_id];
      const decided = decideSkip(state, item, { accepted, by: "owner", ...decidedVia(chat), why: chatWhy(chat) });
      const move = decided.answer;
      return {
        events: decided.events,
        lines: [
          accepted ? `Owner approved skipping step ${question.stage}.${question.step}${inChat(chat)}. ${move.update ? `${updateLine(move.update)} ` : ""}${nextLine(move, item)}` : `Owner rejected skipping step ${question.stage}.${question.step} in chat: "${quote(chat.quote)}". Do the step.`
        ]
      };
    }
  }
}
var nextLine = (move, item) => move.done ? DELIVER_LINE : move.session_done ? `This session's stages are done: the work item waits at step ${move.next.stage}.${move.next.step}. Stop, and tell Owner. ${resumeLine(item)}` : move.waiting_for_labels ? `Next: step ${move.next.stage}.${move.next.step}, which can't be told without label ${move.waiting_for_labels.map((wait) => wait.label).join(", ")} (${move.waiting_for_labels[0].needed_by} needs it), not reported yet: send it as \`labels\` with work_item_skip when it makes the step not apply, or with the step's gate (work_item_gate) when it makes it apply.` : `Next: step ${move.next.stage}.${move.next.step} (work_item_status shows it).`;
var updateLine = (update) => `The work item updated from workflow ${update.from_version} to ${update.to_version}, keeping ${update.kept.length ? `step ${update.kept.join(", ")}` : "no step"} as done.`;
var wordsKeyOf = (question) => questionKeyOf(question);
function wordsWindowOf(state, question) {
  if (question.kind === "item_abandon") return { since: "event", event: question.last_move, item: question.work_item_id };
  if (question.kind === "staged_change") return { since: "event", event: state.staged.hand_in.event };
  if (question.kind === "staged_drop") return { since: "event", event: question.edit };
  if (question.kind === "staged_edit") return { since: "event", event: state.stagingWordsSince, used: state.stagingWordsUsed };
  if (question.stage === null || question.step === null) return { since: "start", work_item_id: question.work_item_id };
  const workflow = workflowOfWorkItem(state, state.workItems[question.work_item_id]);
  const guid = stepGuidAt(workflow, question.stage, question.step);
  return {
    since: "step",
    work_item_id: question.work_item_id,
    stage: question.stage,
    step: question.step,
    ...guid ? { step_guid: guid } : {},
    afterOwnerDecision: true,
    ...question.kind === "step_skip" ? { inAdvance: true } : {}
  };
}

// src/core/workflowPage.ts
function processOf(workflow, stage, step) {
  return {
    instruction: step.instruction,
    gate: step.gate,
    report: step.report,
    skippable: step.skippable ?? null,
    update: step.update ?? null,
    when: conditionTextInWords(step.if),
    labels: [...new Set([stage.if, step.if].flatMap((condition) => condition ? labelsOf(parseCondition(condition)) : []))].map((name) => ({ name, description: workflow.labels.find((label) => label.name === name)?.description ?? "" })),
    rules: step.rules.map((ref) => {
      const rule = findRule(workflow, ref);
      return rule ? { ref, policy: rule.policy, id: rule.id, rule: rule.rule, verified_by: rule.verified_by } : { ref, policy: ref.split(" ")[0] ?? ref, id: ref.split(" ")[1] ?? "", rule: "(no such rule)", verified_by: "" };
    })
  };
}
var capturesOf = (workflow) => workflow.tool_captures.map(({ name, command, keep }) => ({ name, command, keep }));
var workflowMeasuresOf = (workflow) => workflow.measures.map(({ name, short: short2, color, definition, show }) => ({ name, short: short2, color, definition, show }));
function policiesOf(workflow) {
  const stepsByRuleRef = /* @__PURE__ */ new Map();
  for (const stage of workflow.stages) {
    for (const step of stage.steps) {
      const entry = { ref: `${stage.n}.${step.n}`, step_guid: step.guid, stage_n: stage.n, step_n: step.n, stage_name: stage.name, step_name: step.name };
      for (const ref of step.rules) {
        const list = stepsByRuleRef.get(ref) ?? [];
        list.push(entry);
        stepsByRuleRef.set(ref, list);
      }
    }
  }
  return workflow.policies.map((policy) => ({
    guid: policy.guid,
    name: policy.name,
    rules: policy.rules.map((rule) => {
      const ref = `${policy.name} ${rule.id}`;
      return {
        guid: rule.guid,
        id: rule.id,
        ref,
        rule: rule.rule,
        verified_by: rule.verified_by,
        steps: stepsByRuleRef.get(ref) ?? []
      };
    })
  }));
}
function stepsOf3(workflow) {
  return workflow.stages.flatMap((stage) => stage.steps.map((step) => ({ stage, step, ref: `${stage.n}.${step.n}` })));
}
function afterView(base, after) {
  const before = stepsOf3(base);
  const afterSteps = new Set(stepsOf3(after).map(({ step }) => step.guid));
  const baseMeasures = workflowMeasuresOf(base);
  const afterMeasures = workflowMeasuresOf(after);
  const afterMeasureNames = new Set(afterMeasures.map((measure) => measure.name));
  return {
    workflow_version: after.version,
    policies: policiesOf(after),
    workflow_measures: afterMeasures.map((measure) => {
      const earlier = baseMeasures.find((candidate) => candidate.name === measure.name);
      if (!earlier) return { ...measure, mark: "new", was: null };
      const changed = earlier.short !== measure.short || earlier.color !== measure.color || earlier.definition !== measure.definition || earlier.show !== measure.show;
      return { ...measure, mark: changed ? "changed" : null, was: changed ? earlier : null };
    }),
    removed_measures: baseMeasures.filter((measure) => !afterMeasureNames.has(measure.name)),
    tool_captures: capturesOf(after),
    key_pattern: after.key_pattern ?? null,
    removed_stages: base.stages.filter((stage) => !after.stages.some((candidate) => candidate.guid === stage.guid)).map((stage) => ({ n: stage.n, name: stage.name, steps: stage.steps.map((step) => ({ ref: `${stage.n}.${step.n}`, name: step.name })) })),
    stages: after.stages.map((stage) => {
      const earlierStage = base.stages.find((candidate) => candidate.guid === stage.guid);
      const stageMark = !earlierStage ? "new" : earlierStage.name !== stage.name || earlierStage.purpose !== stage.purpose || earlierStage.if !== stage.if ? "changed" : null;
      return {
        n: stage.n,
        guid: stage.guid,
        name: stage.name,
        purpose: stage.purpose,
        if: stage.if ?? null,
        when: conditionTextInWords(stage.if),
        mark: stageMark,
        was: stageMark === "changed" && earlierStage ? { name: earlierStage.name, purpose: earlierStage.purpose, when: conditionTextInWords(earlierStage.if) } : null,
        removed: earlierStage ? earlierStage.steps.filter((step) => !afterSteps.has(step.guid)).map((step) => ({ ref: `${earlierStage.n}.${step.n}`, name: step.name })) : [],
        steps: stage.steps.map((step) => {
          const earlier = before.find((candidate) => candidate.step.guid === step.guid);
          const ref = `${stage.n}.${step.n}`;
          const changed = earlier !== void 0 && !stepUnchanged(base, after, step.guid);
          return {
            n: step.n,
            guid: step.guid,
            name: step.name,
            gate: step.gate,
            if: step.if ?? null,
            when: conditionTextInWords(step.if),
            alternative: alternativeOf(after, step.if),
            process: processOf(after, stage, step),
            mark: !earlier ? "new" : changed ? "changed" : earlier.ref !== ref ? "moved" : null,
            was_at: earlier && earlier.ref !== ref ? earlier.ref : null,
            was: changed ? { name: earlier.step.name, ...processOf(base, earlier.stage, earlier.step) } : null
          };
        })
      };
    })
  };
}
function stagedViews(state) {
  const staged = state.staged;
  const workflow = state.workflow;
  if (!staged || !workflow) return { staged: null, after: null };
  const base = findVersion(state, staged.base_version) ?? workflow;
  let applied;
  let problem = null;
  try {
    applied = applyStagedChanges(base, staged.changes);
  } catch (error) {
    problem = error.message;
  }
  const handIn = staged.hand_in;
  const waiting = pendingOwnerQuestions(state).some((question) => question.kind === "staged_change");
  return {
    staged: {
      base_version: staged.base_version,
      after_version: applied?.workflow.version ?? null,
      level: applied?.level ?? null,
      does_not_apply: problem,
      workflow_moved: staged.base_version !== workflow.version ? { from: staged.base_version, to: workflow.version } : null,
      changes: staged.changes.map((change, index) => ({
        n: index + 1,
        change: change.change,
        purpose: change.purpose,
        open_items: change.open_items,
        level: (() => {
          const ops = external_exports.array(WorkflowOp).safeParse(change.ops);
          return ops.success ? levelOfOps(ops.data) : "?";
        })()
      })),
      hand_in: handIn ? { n: handIn.n, version: handInVersion(state) ?? null, review: handIn.review, decided: handIn.decided, waiting_for_owner: waiting } : null,
      note: staged.note ?? null
    },
    after: applied ? afterView(base, applied.workflow) : null
  };
}
function alternativeOf(workflow, condition) {
  if (!condition) return null;
  const parsed = parseCondition(condition);
  const name = parsed.kind === "label" ? parsed.name : parsed.kind === "not" && parsed.operand.kind === "label" ? parsed.operand.name : void 0;
  if (name === void 0) return null;
  const label = workflow.labels.find((candidate) => candidate.name === name);
  return { input: label?.from_input?.name ?? name, value: conditionInWords(parsed) };
}
var conditionTextInWords = (condition) => condition ? conditionInWords(parseCondition(condition)) : null;
function workflowPageView(events, at) {
  const eventsUntilAt = at ? events.filter((event) => event.at <= at) : events;
  const state = foldState(eventsUntilAt);
  const workflow = state.workflow;
  if (!workflow) return void 0;
  const stages = workflow.stages.map((stage) => ({
    n: stage.n,
    guid: stage.guid,
    name: stage.name,
    purpose: stage.purpose,
    if: stage.if ?? null,
    when: conditionTextInWords(stage.if),
    here_now: [],
    waiting_here: [],
    marks: [],
    steps: stage.steps.map((step) => ({
      n: step.n,
      guid: step.guid,
      name: step.name,
      gate: step.gate,
      if: step.if ?? null,
      when: conditionTextInWords(step.if),
      alternative: alternativeOf(workflow, step.if),
      here_now: [],
      waiting_here: [],
      marks: [],
      reviews: { passed: 0, sent_back: 0 },
      process: processOf(workflow, stage, step)
    }))
  }));
  const stepByGuid = new Map(stages.flatMap((stage) => stage.steps.map((step) => [step.guid, { stage, step }])));
  const stageByNumber = new Map(stages.map((stage) => [stage.n, stage]));
  const stageOfStep = (stepGuid, stageNumber) => (stepGuid ? stepByGuid.get(stepGuid)?.stage : void 0) ?? (stageNumber !== null ? stageByNumber.get(stageNumber) : void 0);
  const progressByItem = /* @__PURE__ */ new Map();
  for (const event of eventsUntilAt) {
    if (event.type !== "work_reported" && event.type !== "gate_submitted" && event.type !== "gate_verdict") continue;
    if (event.type === "work_reported" && event.kind === "added_step") continue;
    let entry = progressByItem.get(event.work_item_id);
    if (!entry) progressByItem.set(event.work_item_id, entry = { stepGuids: /* @__PURE__ */ new Set(), stages: /* @__PURE__ */ new Set() });
    if (event.step_guid) entry.stepGuids.add(event.step_guid);
    if (event.stage !== null) entry.stages.add(event.stage);
  }
  const waitingToDeliver = [];
  const atBuiltInStep = [];
  let deliveredCount = 0;
  let abandonedCount = 0;
  for (const item of Object.values(state.workItems)) {
    if (item.status === "delivered") {
      deliveredCount++;
      continue;
    }
    if (item.status === "abandoned") {
      abandonedCount++;
      continue;
    }
    const itemRef = { work_item_id: item.work_item_id, issue: item.issue, ...item.stopped ? { stopped: true } : {} };
    const itemWorkflow = workflowOfWorkItem(state, item);
    const currentPosition = item.stage === null ? item : firstApplyingPosition(itemWorkflow, item, labelValuesOf(itemWorkflow, item.labels));
    if (currentPosition.stage === null || currentPosition.step === null) {
      waitingToDeliver.push(itemRef);
      continue;
    }
    if (currentPosition.stage === BUILT_IN_STEP.stage) {
      atBuiltInStep.push(itemRef);
      continue;
    }
    const stepGuid = stepGuidAt(itemWorkflow, currentPosition.stage, currentPosition.step);
    const stepOnPage = stepGuid ? stepByGuid.get(stepGuid) : void 0;
    const targetStage = stepOnPage?.stage ?? stageOfStep(null, currentPosition.stage);
    const itemStage = itemWorkflow.stages.find((stage) => stage.n === currentPosition.stage);
    const stageStepGuids = /* @__PURE__ */ new Set([
      ...itemStage?.steps.map((step) => step.guid) ?? [],
      ...targetStage?.steps.map((step) => step.guid) ?? []
    ]);
    const progress = progressByItem.get(item.work_item_id);
    const hasStageProgress = item.passed_step_guids.some((guid) => stageStepGuids.has(guid)) || item.pending_gate?.stage === currentPosition.stage || progress !== void 0 && ([...stageStepGuids].some((guid) => progress.stepGuids.has(guid)) || progress.stages.has(currentPosition.stage));
    if (stepOnPage) {
      stepOnPage.step.here_now.push(itemRef);
      if (!hasStageProgress) stepOnPage.step.waiting_here.push(itemRef);
    }
    if (targetStage) {
      targetStage.here_now.push(itemRef);
      if (!hasStageProgress) targetStage.waiting_here.push(itemRef);
    }
  }
  const workItemRefOf = (workItemId) => ({ work_item_id: workItemId, issue: state.workItems[workItemId]?.issue ?? workItemId });
  const addMark = (counts, mark) => {
    let count2 = counts.find((candidate) => candidate.measure === mark.measure);
    if (!count2) counts.push(count2 = { measure: mark.measure, count: 0, items: [] });
    count2.count++;
    if (!count2.items.some((item) => item.work_item_id === mark.work_item_id)) count2.items.push(workItemRefOf(mark.work_item_id));
  };
  for (const event of eventsUntilAt) {
    if (event.type !== "gate_verdict" || event.by !== "drillmaster") continue;
    const stepOnPage = event.step_guid ? stepByGuid.get(event.step_guid) : void 0;
    if (stepOnPage) stepOnPage.step.reviews[event.accepted ? "passed" : "sent_back"]++;
  }
  const { measures, marks } = marksOf(eventsUntilAt, workflow);
  const noStep = [];
  for (const mark of marks) {
    const target = mark.step_guid ? stepByGuid.get(mark.step_guid) : void 0;
    if (target) {
      addMark(target.stage.marks, mark);
      addMark(target.step.marks, mark);
    } else {
      addMark(noStep, mark);
    }
  }
  const inKeyOrder = (counts) => counts.sort((a, b) => measures.findIndex((measure) => measure.name === a.measure) - measures.findIndex((measure) => measure.name === b.measure));
  for (const stage of stages) {
    inKeyOrder(stage.marks);
    for (const step of stage.steps) inKeyOrder(step.marks);
  }
  return {
    at: at ?? eventsUntilAt.at(-1)?.at ?? "",
    workflow_version: workflow.version,
    stages,
    policies: policiesOf(workflow),
    delivered: deliveredCount,
    abandoned: abandonedCount,
    waiting_to_deliver: waitingToDeliver,
    at_built_in_step: atBuiltInStep,
    measures,
    workflow_measures: workflowMeasuresOf(workflow),
    no_step: inKeyOrder(noStep),
    tool_captures: capturesOf(workflow),
    key_pattern: workflow.key_pattern ?? null,
    ...stagedViews(state),
    asked: askedBand(state)
  };
}
function askedBand(state) {
  const ask = state.stageAsk;
  if (!ask) return null;
  const does = stagedAskEffect(state);
  const named = ask.staging.n ? state.staged?.changes[ask.staging.n - 1]?.change : void 0;
  return {
    ask: ask.ask,
    edit: ask.staging.action === "amend" ? "patch" : ask.staging.action,
    change: ask.staging.change ?? named ?? null,
    purpose: ask.staging.purpose ?? null,
    does: Array.isArray(does) ? does : [],
    does_not_apply: Array.isArray(does) ? null : does.error,
    asked_at: ask.at
  };
}

// src/core/workItemPage.ts
function workItemPageView(events, workItemId, at) {
  const eventsUntilAt = at ? events.filter((event) => event.at <= at) : events;
  const state = foldState(eventsUntilAt);
  const item = state.workItems[workItemId];
  if (!item) return void 0;
  const workflow = workflowOfWorkItem(state, item);
  const projectDir = eventsUntilAt.find((event) => event.type === "project_initialized")?.dir ?? "";
  const itemEvents = eventsUntilAt.filter((event) => "work_item_id" in event && event.work_item_id === workItemId);
  const labelValues = labelValuesOf(workflow, item.labels);
  const currentPosition = item.status === "delivered" || item.stage === null ? null : firstApplyingPosition(workflow, item, labelValues);
  const { measures, marks } = marksOf(eventsUntilAt, state.workflow, workItemId);
  const itemMark = ({ work_item_id: _workItemId, step_guid: _stepGuid, ...mark }) => mark;
  const submittedStepRefByTraceId = /* @__PURE__ */ new Map();
  for (const event of itemEvents) {
    if (event.type !== "work_trace" || !event.tool || !GATE_TOOL_NAME.test(event.tool) || !event.input) continue;
    try {
      const submittedStepRef = JSON.parse(event.input).step;
      if (typeof submittedStepRef === "string") submittedStepRefByTraceId.set(event.id, submittedStepRef.replace(/^step\s+/, "").trim());
    } catch {
    }
  }
  const passedStepGuids = new Set(item.passed_step_guids);
  const skippedStepGuids = new Set(item.skipped_step_guids);
  const workingTime = workingTimeOf(eventsUntilAt, workItemId, state);
  const tokensOfItems = tokensByItem(eventsUntilAt);
  const stepTokens = stepTokensOf(eventsUntilAt, workItemId, workingTime.lastStep, tokensOfItems);
  const stages = workflow.stages.map((stage) => {
    const steps = stage.steps.map((step) => {
      const stepRef2 = `${stage.n}.${step.n}`;
      const isBuiltIn = step.guid === "";
      const isAtStep = (event) => isBuiltIn ? !event.step_guid && event.stage === stage.n && event.step === step.n : event.step_guid === step.guid;
      const verdicts = itemEvents.filter((event) => event.type === "gate_verdict" && isAtStep(event));
      const skipDecision = itemEvents.find((event) => event.type === "step_skip_decided" && isAtStep(event) && event.accepted);
      const submissions = itemEvents.filter((event) => event.type === "gate_submitted" && isAtStep(event));
      const lastSubmission = submissions.at(-1);
      const calls = itemEvents.filter(
        (event) => event.type === "work_trace" && FINISHED_CALL_HOOKS.has(event.hook) && (submittedStepRefByTraceId.has(event.id) ? submittedStepRefByTraceId.get(event.id) === stepRef2 : isAtStep(event))
      );
      const skipped = isBuiltIn ? skipDecision !== void 0 : skippedStepGuids.has(step.guid);
      const passed = isBuiltIn ? verdicts.some((verdict) => verdict.accepted) || item.gates_done && !skipped : passedStepGuids.has(step.guid);
      const isHere = currentPosition !== null && currentPosition.stage === stage.n && currentPosition.step === step.n;
      const isBeforeCurrent = currentPosition !== null && currentPosition.stage !== null && currentPosition.step !== null && (stage.n < currentPosition.stage || stage.n === currentPosition.stage && step.n < currentPosition.step);
      const passedOver = !skipped && !passed && isBeforeCurrent;
      const conditionSkipWhy = step.if ? `only when ${conditionInWords(parseCondition(step.if))}; ${describeLabelsOf(parseCondition(step.if), labelValues)}` : "";
      const keptTraceIds = new Map(submissions.flatMap((submission) => submission.capture_traces ?? []).map((id) => [id, true]));
      return {
        n: step.n,
        guid: step.guid,
        name: step.name,
        gate: step.gate,
        if: step.if ?? null,
        when: step.if ? conditionInWords(parseCondition(step.if)) : null,
        alternative: alternativeOf(workflow, step.if),
        status: skipped || passedOver ? "skipped" : isHere ? "here" : passed ? "passed" : "ahead",
        happened: {
          skip: skipped && skipDecision ? { by: skipDecision.by, why: skipDecision.by === "condition" ? conditionSkipWhy : skipDecision.why } : skipped || passedOver ? { by: "condition", why: conditionSkipWhy } : null,
          verdicts: verdicts.map((verdict) => ({ at: verdict.at, by: verdict.by, accepted: verdict.accepted, why: verdict.why })),
          reports: itemEvents.filter((event) => event.type === "work_reported" && isAtStep(event)).map((report) => ({ kind: report.kind, text: report.text, artifacts: report.artifacts ?? [] })),
          submitted: lastSubmission?.text ?? null,
          submitted_artifacts: lastSubmission?.artifacts ?? [],
          waiting_for: isHere && item.pending_gate && item.pending_gate.stage === stage.n && item.pending_gate.step === step.n ? item.pending_gate.gate : null
        },
        evidence: {
          self_check: (lastSubmission?.self_check ?? []).map((check) => ({ rule: check.rule, accepted: check.accepted, evidence: check.evidence })),
          kept_output: itemEvents.filter((event) => event.type === "work_trace" && keptTraceIds.has(event.id)).flatMap((trace) => (trace.captures ?? []).map((capture) => ({ tool: shownToolName(trace.tool ?? ""), name: capture.name, lines: [...new Set(capture.lines)] })))
        },
        calls: calls.map((call) => ({ at: call.at, tool: shownToolName(call.tool ?? ""), did: whatCallDid(call.input, projectDir), failed: call.error === true || call.hook === "PostToolUseFailure", session: call.session_id })),
        marks: marks.filter((mark) => mark.step_guid === step.guid).map(itemMark),
        working_seconds: secondsOfStep(workingTime, stage.n, step),
        ...tokensOfSteps(stepTokens, [keyOfWorkflowStep(stage.n, step)])
      };
    });
    return {
      n: stage.n,
      guid: stage.guid,
      name: stage.name,
      steps,
      working_seconds: steps.reduce((sum, step) => sum + step.working_seconds, 0),
      ...tokensOfSteps(stepTokens, stage.steps.map((step) => keyOfWorkflowStep(stage.n, step)))
    };
  });
  const stepGuidsOnRoute = new Set(stages.flatMap((stage) => stage.steps.map((step) => step.guid)));
  const delivery = item.status === "abandoned" ? void 0 : itemEvents.find((event) => event.type === "work_item_delivered");
  const postMortems = itemEvents.flatMap((event) => event.type === "post_mortem_written" && event.author === "agent" ? [{ author: event.author, keep: event.keep.map((feedback) => feedback.text), change: event.change.map((feedback) => feedback.text) }] : []);
  return {
    at: at ?? eventsUntilAt.at(-1)?.at ?? "",
    work_item_id: workItemId,
    issue: item.issue,
    key: item.key,
    title: item.title,
    kind: labelsOfItem(state, item),
    description: item.description,
    status: item.status,
    workflow_version: item.workflow_version,
    stages,
    delivered: delivery ? {
      at: delivery.at,
      summary: delivery.summary ?? null,
      artifacts: delivery.artifacts ?? [],
      added_steps: itemEvents.flatMap((event) => event.type === "work_reported" && event.kind === "added_step" ? [{ at: event.at, text: event.text, why: event.why ?? "" }] : []),
      post_mortems: postMortems
    } : null,
    abandoned: item.abandoned ? { at: item.abandoned.at, why: item.abandoned.why, quote: item.abandoned.quote, step: item.abandoned.stage === null ? null : `${item.abandoned.stage}.${item.abandoned.step}`, post_mortems: postMortems } : null,
    stopped: item.status === "active" && item.stopped ? { at: item.stopped.at, why: item.stopped.why, step: stepOf(item.stopped), implicit: item.stopped.implicit !== null } : null,
    holding: holdingOfItem(eventsUntilAt, workItemId),
    measures,
    marks_no_step: marks.filter((mark) => mark.step_guid == null || !stepGuidsOnRoute.has(mark.step_guid)).map(itemMark),
    labels: labelDictionaryOf(state, item, workflow),
    label_records: labelRecordsOf(eventsUntilAt, workItemId).map((record2) => {
      const common = { at: record2.at, at_start: !record2.work_item_id, step: record2.stage === null ? null : `${record2.stage}.${record2.step}` };
      const nameOf2 = (label) => labelNameOf(state, item, label.guid, label.name);
      return record2.type === "labels_checked" ? { type: record2.type, ...common, labels: record2.labels.map((label) => ({ name: nameOf2(label), value: label.value })), accepted: record2.accepted, why: record2.why, error: record2.error ?? null } : { type: record2.type, ...common, labels: record2.labels.map((label) => ({ name: nameOf2(label) })), needed_by: { kind: record2.needed_by.kind, name: record2.needed_by.name } };
    }),
    tokens: itemTokensView(eventsUntilAt, workItemId, tokensOfItems),
    working_seconds: workingTime.seconds,
    measures_judged: measureJudgementEventsOf(eventsUntilAt).some((event) => event.work_item_id === workItemId)
  };
}
function workItemStepsOf(events, workItemId) {
  const state = foldState(events);
  const item = state.workItems[workItemId];
  if (!item) return void 0;
  const workingTime = workingTimeOf(events, workItemId, state);
  const stepTokens = stepTokensOf(events, workItemId, workingTime.lastStep);
  const wasAt = new Set(item.positions.map(stepKeyOf));
  const steps = workflowOfWorkItem(state, item).stages.flatMap((stage) => {
    const throughSteps = stage.steps.filter((step) => {
      const key = keyOfWorkflowStep(stage.n, step);
      return wasAt.has(key) || workingTime.bySteps.has(key) || stepTokens.buckets?.has(key);
    });
    if (!throughSteps.length) return [];
    const keys = throughSteps.map((step) => keyOfWorkflowStep(stage.n, step));
    return [
      { stage: String(stage.n), name: stage.name, working_seconds: keys.reduce((sum, key) => sum + (workingTime.bySteps.get(key) ?? 0), 0), ...tokensOfSteps(stepTokens, keys) },
      ...throughSteps.map((step) => ({ step: `${stage.n}.${step.n}`, name: step.name, working_seconds: secondsOfStep(workingTime, stage.n, step), ...tokensOfSteps(stepTokens, [keyOfWorkflowStep(stage.n, step)]) }))
    ];
  });
  return { working_seconds: workingTime.seconds, steps };
}
var stepOf = (at) => at.stage === null ? null : `${at.stage}.${at.step}`;
function holdingOfItem(events, workItemId) {
  const holding = [];
  for (const [index, event] of events.entries()) {
    if (!("work_item_id" in event) || event.work_item_id !== workItemId) continue;
    if (event.type === "work_item_stopped") holding.push({ at: event.at, kind: event.implicit ? "left" : "stopped", step: stepOf(event), why: event.why });
    if (event.type === "work_item_resumed" && event.took_over_from) {
      const item = foldState(events.slice(0, index + 1)).workItems[workItemId];
      holding.push({ at: event.at, kind: "taken_over", step: stepOf(item), why: "" });
    }
  }
  return holding;
}
var SUMMARY_LENGTH = 90;
var oneLineSummaryOf = (description) => shortened(
  description.split(/(?<=\.)\s|\n/)[0].replace(/^\w+:\s*/, "").replace(/\.$/, ""),
  SUMMARY_LENGTH
);
function workItemsListView(events, at) {
  const eventsUntilAt = at ? events.filter((event) => event.at <= at) : events;
  const state = foldState(eventsUntilAt);
  const { measures, marks } = state.workflow ? marksOf(eventsUntilAt, state.workflow) : { measures: [], marks: [] };
  const marksByItemId = /* @__PURE__ */ new Map();
  for (const mark of marks) marksByItemId.set(mark.work_item_id, [...marksByItemId.get(mark.work_item_id) ?? [], mark]);
  const items = Object.values(state.workItems).sort((a, b) => b.started_at.localeCompare(a.started_at)).map((item) => {
    const workflow = workflowOfWorkItem(state, item);
    const currentPosition = item.status === "delivered" || item.stage === null ? null : firstApplyingPosition(workflow, item, labelValuesOf(workflow, item.labels));
    const currentStep = currentPosition?.stage != null && currentPosition.step != null ? workflow.stages.find((stage) => stage.n === currentPosition.stage)?.steps.find((candidate) => candidate.n === currentPosition.step) : void 0;
    return {
      work_item_id: item.work_item_id,
      issue: item.issue,
      key: item.key,
      title: item.title,
      kind: labelsOfItem(state, item),
      summary: item.abandoned ? shortened(item.abandoned.why, SUMMARY_LENGTH) : oneLineSummaryOf(item.description),
      status: item.status,
      started_at: item.started_at,
      at_step: currentStep ? currentStep.name : null,
      /** Where an open item's work was stopped (issue #54), until it is resumed. */
      stopped_at: item.status === "active" && item.stopped ? stepOf(item) ?? "delivery" : null,
      marks: countsByMeasure(measures, marksByItemId.get(item.work_item_id) ?? [])
    };
  });
  return { measures, items, tokens: projectTokens(eventsUntilAt) };
}
function labelsOfItem(state, item) {
  const applying = namedLabelsOf(state, item).filter((label) => label.value).map((label) => label.name);
  return applying.length ? applying.join(", ") : null;
}
function labelDictionaryOf(state, item, workflow) {
  const reported = namedLabelsOf(state, item);
  const listed = workflow.labels.map((label) => {
    const report = reported.find((candidate) => candidate.guid === label.guid);
    return { name: report?.name ?? label.name, description: label.description, value: report?.value ?? null };
  });
  const others = reported.filter((report) => !workflow.labels.some((label) => label.guid === report.guid)).map((report) => ({ name: report.name, description: state.workflow?.labels.find((label) => label.guid === report.guid)?.description ?? "", value: report.value }));
  return [...listed, ...others];
}

// src/core/find.ts
var ITEM_STATES = ["active", "delivered", "abandoned"];
var WAITING_FOR = ["owner", "drillmaster", "agent", "labels", "deliver", "post_mortem", "none"];
var DEFAULT_LIMIT = 30;
var MAX_LIMIT = 200;
var STALE_OWNER_NOTE = 'waiting "owner" is as Drillmaster last knew it: Owner may have answered in chat since; work_item_status reads it.';
var DRILLMASTER_TOOL = /(?:^|__)(workflow_\w+|work_\w+|query_logs|viewer_open|drillmaster_upgrade)$/;
var DECISIONS = /* @__PURE__ */ new Set(["gate_verdict", "step_skip_decided", "work_item_updated", "work_item_delivered", "work_item_abandoned"]);
function activityOf2(events) {
  const last = /* @__PURE__ */ new Map();
  const deliveredAt = /* @__PURE__ */ new Map();
  for (const event of events) {
    if (!("work_item_id" in event) || !event.work_item_id) continue;
    const id = event.work_item_id;
    if (event.type === "work_item_delivered" && !deliveredAt.has(id)) deliveredAt.set(id, event.at);
    const counts = ITEM_MOVES.has(event.type) || DECISIONS.has(event.type) || event.type === "work_trace" && !(event.tool && DRILLMASTER_TOOL.test(event.tool));
    if (counts && event.at > (last.get(id) ?? "")) last.set(id, event.at);
  }
  return { last, deliveredAt, sessions: sessionsLastActive(events) };
}
var words = (text) => (text ?? "").toLowerCase().split(/\s+/).filter(Boolean);
var stepLabel2 = (stage, step, name) => `${stage}.${step} ${name}`;
function positionOf(item, workflow) {
  if (item.status !== "active" || item.stage === null || item.step === null) return null;
  if (item.pending_gate) return { stage: item.pending_gate.stage, step: item.pending_gate.step };
  const position = firstApplyingPosition(workflow, { stage: item.stage, step: item.step }, labelValuesOf(workflow, item.labels));
  return position.stage === null ? null : position;
}
function latestPlaceOf(latest, workflow, position) {
  const guid = stepGuidAt(workflow, position.stage, position.step);
  if (position.stage === 0 && !guid) return { stepGuid: null, stageGuid: null, at: "0.1", builtIn: true };
  const stage = latest?.stages.find((candidate) => candidate.steps.some((candidate2) => candidate2.guid === guid));
  const step = stage?.steps.find((candidate) => candidate.guid === guid);
  return { stepGuid: guid ?? null, stageGuid: stage?.guid ?? null, at: stage && step ? `${stage.n}.${step.n}` : null, builtIn: false };
}
function waitingOf(item, position, labelWaits) {
  if (item.status === "delivered" && !item.post_mortems.includes("agent")) return "post_mortem";
  if (item.status !== "active") return void 0;
  if (item.pending_gate?.gate === "owner" || item.pending_skip?.decided_by === "owner") return "owner";
  if (item.pending_gate?.review_failed) return "agent";
  if (item.pending_gate || item.pending_skip) return "drillmaster";
  if (labelWaits.length) return "labels";
  if (position === null) return "deliver";
  return "none";
}
function candidateOf(state, item, activity) {
  const workflow = workflowOfWorkItem(state, item);
  const position = positionOf(item, workflow);
  const place = position ? latestPlaceOf(state.workflow, workflow, position) : null;
  const labelWaits = item.status === "active" ? [...new Set(waitingForLabelsOf(state, item).map((wait) => wait.name))] : [];
  const waiting = waitingOf(item, position, labelWaits);
  const named = (stage, step) => {
    const found = workflow.stages.find((candidate) => candidate.n === stage);
    const name = found?.steps.find((candidate) => candidate.n === step)?.name;
    return { stage: found ? `${found.n} ${found.name}` : null, step: name ? stepLabel2(stage, step, name) : null };
  };
  const common = {
    key: item.key,
    title: item.title,
    summary: oneLineSummaryOf(item.description),
    work_item_id: item.work_item_id,
    state: item.status
  };
  const tail = {
    labels: Object.fromEntries(namedLabelsOf(state, item).map((label) => [label.name, label.value])),
    started_at: item.started_at,
    last_activity: activity.last.get(item.work_item_id) ?? item.started_at,
    workflow_version: item.workflow_version
  };
  let row;
  if (item.status === "active") {
    const shown = position ? named(position.stage, position.step) : { stage: null, step: null };
    row = { ...common, ...shown, at: place?.at ?? null, waiting, ...labelWaits.length ? { waiting_for_labels: labelWaits } : {}, ...holdingOf(item, activity.sessions), ...tail };
  } else if (item.status === "delivered") {
    row = { ...common, ...waiting ? { waiting } : {}, ...tail, delivered_at: activity.deliveredAt.get(item.work_item_id) ?? tail.last_activity };
  } else {
    const stopped = item.abandoned;
    const stoppedAt = stopped && stopped.stage !== null && stopped.step !== null ? named(stopped.stage, stopped.step).step : null;
    row = { ...common, ...tail, abandoned_at: stopped?.at ?? tail.last_activity, abandoned_at_step: stoppedAt, abandoned_why: stopped ? firstLine(stopped.why) : "" };
  }
  return { item, row, place };
}
var firstLine = (text) => text.trim().split("\n")[0].trim();
function listOfStages(latest) {
  return latest.stages.map((stage) => `${stage.n} ${stage.name} (${stage.steps.map((step) => stepLabel2(stage.n, step.n, step.name)).join(", ")})`).join("; ");
}
function atEntryOf(latest, entry) {
  const text = entry.trim().replace(/^(stage|step)\s+/i, "");
  if (text === "0" || text === "0.1") return { kind: "built-in" };
  const stages = latest?.stages ?? [];
  const refuse2 = (why) => new Refused(
    `${why} ${stages.length ? `The stages and steps of workflow ${latest.version}: ${listOfStages(latest)}.` : `Workflow ${latest?.version ?? ""} has no work stages yet.`.replace("  ", " ")} "0.1", the built-in step of a workflow version without stages, is always accepted.`
  );
  const stepMatch = /^(\d+)\.(\d+)$/.exec(text);
  if (stepMatch) {
    const step = stages.find((stage) => stage.n === Number(stepMatch[1]))?.steps.find((candidate) => candidate.n === Number(stepMatch[2]));
    if (!step) throw refuse2(`There is no stage or step "${entry}" in the latest workflow.`);
    return { kind: "step", guid: step.guid };
  }
  if (/^\d+$/.test(text)) {
    const stage = stages.find((candidate) => candidate.n === Number(text));
    if (!stage) throw refuse2(`There is no stage or step "${entry}" in the latest workflow.`);
    return { kind: "stage", guid: stage.guid };
  }
  const byName = stages.filter((stage) => stage.name === text);
  if (byName.length === 1) return { kind: "stage", guid: byName[0].guid };
  if (byName.length > 1) throw new Refused(`Several stages of workflow ${latest.version} are named "${text}": name it by its number, ${byName.map((stage) => stage.n).join(", ")}.`);
  throw refuse2(`There is no stage or step "${entry}" in the latest workflow: a stage is named by its number or its exact name, a step by <stage>.<step>.`);
}
var isAt = (place, entry) => {
  if (!place) return false;
  if (entry.kind === "built-in") return place.builtIn;
  return entry.kind === "step" ? place.stepGuid === entry.guid : place.stageGuid === entry.guid;
};
function labelGuidFor(state, item, name) {
  const own = findVersion(state, item.workflow_version)?.labels.find((label) => label.name === name);
  if (own) return own.guid;
  const latest = state.workflow?.labels.find((label) => label.name === name);
  if (latest) return latest.guid;
  return namedLabelsOf(state, item).find((label) => label.name === name)?.guid;
}
function refuseUnknownLabels(state, names) {
  const known = /* @__PURE__ */ new Set([...state.versions.flatMap((version) => version.labels.map((label) => label.name)), ...Object.values(state.workItems).flatMap((item) => namedLabelsOf(state, item).map((label) => label.name))]);
  const unknown2 = names.filter((name) => !known.has(name));
  if (!unknown2.length) return;
  const latest = state.workflow?.labels.map((label) => label.name) ?? [];
  throw new Refused(`There is no label ${unknown2.map((name) => `"${name}"`).join(", ")} in any workflow version.${latest.length ? ` The labels of workflow ${state.workflow.version}: ${latest.join(", ")}.` : ""}`);
}
function rankOf(item, query) {
  if (query.some((word) => item.key !== null && sameKey(item.key, word) || item.work_item_id.toLowerCase() === word)) return 0;
  const title = item.title.toLowerCase();
  return query.every((word) => title.includes(word)) ? 1 : 2;
}
function findWorkItems(events, query) {
  const state = foldState(events);
  const atEntries = query.at?.map((entry) => atEntryOf(state.workflow, entry));
  const labelFilter = Object.entries(query.labels ?? {});
  refuseUnknownLabels(
    state,
    labelFilter.map(([name]) => name)
  );
  const query_ = words(query.text);
  const states = query.states ?? (query.keys ? ITEM_STATES : void 0);
  const activity = activityOf2(events);
  const passesAllButStates = (candidate) => {
    const { item, row, place } = candidate;
    if (query_.length) {
      const haystack = [item.key ?? "", item.work_item_id, item.title, item.description].map((text) => text.toLowerCase());
      if (!query_.every((word) => haystack.some((text) => text.includes(word)))) return false;
    }
    if (query.keys && !query.keys.some((key) => item.key !== null && sameKey(item.key, key))) return false;
    if (atEntries && !atEntries.some((entry) => isAt(place, entry))) return false;
    if (query.waiting && !(row.waiting && query.waiting.includes(row.waiting))) return false;
    for (const [name, wanted] of labelFilter) {
      const guid = labelGuidFor(state, item, name);
      if (!guid || (item.labels[guid]?.value ?? null) !== wanted) return false;
    }
    return true;
  };
  const inStates = (item) => states ? states.includes(item.status) : isOpen(item);
  const matching = Object.values(state.workItems).map((item) => candidateOf(state, item, activity)).filter(passesAllButStates);
  const notShown = {};
  for (const { item } of matching.filter((candidate) => !inStates(candidate.item))) notShown[item.status] = (notShown[item.status] ?? 0) + 1;
  const shown = matching.filter((candidate) => inStates(candidate.item)).sort(
    (a, b) => (query_.length ? rankOf(a.item, query_) - rankOf(b.item, query_) : 0) || b.row.last_activity.localeCompare(a.row.last_activity) || a.item.work_item_id.localeCompare(b.item.work_item_id)
  );
  const limit = query.limit ?? DEFAULT_LIMIT;
  const items = shown.slice(0, limit).map((candidate) => candidate.row);
  return { items, more: shown.length - items.length, not_shown: notShown, ...items.some((row) => row.waiting === "owner") ? { note: STALE_OWNER_NOTE } : {} };
}
var stepRef = (stage, step) => `step ${stage.n}.${step.n}`;
var ruleRefOf = (policyName, ruleId) => `rule ${policyName} ${ruleId}`;
function labelRefsOf(condition) {
  if (!condition) return [];
  try {
    return labelsOf(parseCondition(condition)).map((name) => `label ${name}`);
  } catch {
    return [];
  }
}
function partsOf2(workflow) {
  const steps = workflow.stages.flatMap((stage) => stage.steps.map((step) => ({ stage, step })));
  const checkedBy = (policyName, ruleId) => steps.filter(({ step }) => step.rules.includes(`${policyName} ${ruleId}`)).map(({ stage, step }) => ({ ref: stepRef(stage, step), name: step.name, gate: step.gate }));
  const rulePart = (policy, rule) => ({
    kind: "rule",
    ref: ruleRefOf(policy.name, rule.id),
    policy: `policy ${policy.name}`,
    rule: rule.rule,
    verified_by: rule.verified_by,
    checked_by: checkedBy(policy.name, rule.id)
  });
  const stepPart = (stage, step) => ({
    kind: "step",
    ref: stepRef(stage, step),
    name: step.name,
    stage: { ref: `stage ${stage.n}`, name: stage.name },
    instruction: step.instruction,
    gate: step.gate,
    ...step.skippable ? { skippable: step.skippable } : {},
    ...step.update ? { update: step.update } : {},
    ...step.if ? { if: step.if } : {},
    report: step.report,
    rules: step.rules.map((ruleRef) => {
      const [policyName, ruleId] = ruleRef.split(" ");
      const rule = workflow.policies.find((policy) => policy.name === policyName)?.rules.find((candidate) => candidate.id === ruleId);
      return { ref: `rule ${ruleRef}`, rule: rule?.rule ?? null, verified_by: rule?.verified_by ?? null };
    }),
    labels: labelRefsOf(step.if)
  });
  const stagePart = (stage) => ({
    kind: "stage",
    ref: `stage ${stage.n}`,
    name: stage.name,
    purpose: stage.purpose,
    ...stage.if ? { if: stage.if } : {},
    steps: stage.steps.map((step) => ({ ref: stepRef(stage, step), name: step.name, gate: step.gate })),
    labels: labelRefsOf(stage.if)
  });
  const labelPart = (label) => ({
    kind: "label",
    ref: `label ${label.name}`,
    description: label.description,
    used_by: [...workflow.stages.filter((stage) => labelRefsOf(stage.if).includes(`label ${label.name}`)).map((stage) => `stage ${stage.n}`), ...steps.filter(({ step }) => labelRefsOf(step.if).includes(`label ${label.name}`)).map(({ stage, step }) => stepRef(stage, step))]
  });
  const policyPart = (policy) => ({
    kind: "policy",
    ref: `policy ${policy.name}`,
    rules: policy.rules.map((rule) => {
      const { kind: _kind, policy: _policy, ...inline } = rulePart(policy, rule);
      return inline;
    })
  });
  const capturePart = (capture) => ({ kind: "capture", ref: `capture ${capture.name}`, command: capture.command, keep: capture.keep });
  const all = [
    ...workflow.stages.flatMap((stage) => [
      { kind: "stage", guid: stage.guid, texts: [stage.name, stage.purpose], part: stagePart(stage) },
      ...stage.steps.map((step) => ({ kind: "step", guid: step.guid, texts: [step.name, step.instruction, ...step.report, step.gate], part: stepPart(stage, step) }))
    ]),
    ...workflow.policies.flatMap((policy) => [
      { kind: "policy", guid: policy.guid, texts: [], part: policyPart(policy) },
      ...policy.rules.map((rule) => ({ kind: "rule", guid: rule.guid, texts: [rule.rule, rule.verified_by, rule.id, policy.name], part: rulePart(policy, rule) }))
    ]),
    ...workflow.labels.map((label) => ({ kind: "label", guid: label.guid, texts: [label.name, label.description], part: labelPart(label) })),
    ...workflow.tool_captures.map((capture) => ({ kind: "capture", guid: capture.guid, texts: [capture.name, capture.command, capture.keep], part: capturePart(capture) }))
  ];
  return all;
}
function findWorkflowParts(state, query) {
  if (!state.workflow) throw new WorkflowQueryError("This project has no workflow yet. Owner sets the objective first (/drillmaster:setup, which calls workflow_setup).");
  const found = query.version === void 0 ? state.workflow : findVersion(state, toSemver(query.version));
  if (!found) throw new WorkflowQueryError(`There is no workflow version ${query.version}; the latest is ${state.workflow.version}.`);
  const refs = query.refs ?? [];
  const query_ = words(query.text);
  if (!refs.length && !query_.length) throw new Refused("workflow_find needs `refs` or `text`: the parts refs name, or the parts words find. workflow_get describes the whole workflow, or one stage.");
  const workflow = withBuiltInStep(found);
  const all = partsOf2(workflow);
  const chosen = [];
  const add = (entry) => {
    if (!chosen.includes(entry)) chosen.push(entry);
  };
  for (const ref of refs) {
    if (parseRef(ref).kind === "tool") throw new Refused(`"${ref}" names a Drillmaster tool, not a part of the workflow: workflow_find reads stages, steps, policies, rules, labels and captures.`);
    const resolved = resolveRef(workflow, ref);
    const named = all.filter((entry) => entry.kind === resolved.kind && entry.guid === resolved.guid);
    const options = resolved.kind === "label" && !named.length ? all.filter((entry) => entry.kind === "label" && workflow.labels.some((label) => label.guid === entry.guid && label.from_input?.guid === resolved.guid)) : [];
    for (const entry of [...named, ...options]) add(entry);
  }
  if (query_.length) {
    for (const entry of all) {
      const texts = entry.texts.map((text) => text.toLowerCase());
      if (query_.every((word) => texts.some((text) => text.includes(word)))) add(entry);
    }
  }
  return { version: found.version, parts: chosen.map((entry) => entry.part) };
}

// src/core/logQuery.ts
import { createHash } from "node:crypto";

// src/core/drillmasterPage.ts
var TOOL_REF = /^tool (\S+)$/;
var newestFirst = (a, b) => b.at.localeCompare(a.at);
function complaintsByTool(events, toolNames) {
  const state = foldState(events);
  const issueOf = (workItemId) => state.workItems[workItemId]?.issue ?? workItemId;
  const complaintsOfTool = /* @__PURE__ */ new Map();
  const addComplaint = (tool, complaint) => complaintsOfTool.set(tool, [...complaintsOfTool.get(tool) ?? [], complaint]);
  for (const event of events) {
    if (event.type === "post_mortem_written" && event.author === "agent") {
      const postMortem = event;
      const source = "agent post mortem";
      postMortem.change.forEach((feedback, index) => {
        const toolsMentioned = new Set(feedback.refs.flatMap((mention) => TOOL_REF.exec(mention.ref)?.[1] ?? []).map(currentToolName));
        for (const tool of toolsMentioned) addComplaint(tool, { id: `${event.id}#${index}`, at: event.at, source, work_item_id: event.work_item_id, issue: issueOf(event.work_item_id), text: feedback.text });
      });
    }
    if (event.type === "work_reported" && event.kind === "impediment") {
      const report = event;
      for (const tool of [.../* @__PURE__ */ new Set([...toolNames, ...Object.values(OLD_TOOL_NAMES)])].filter((name) => namesOfTool(name).some((named) => new RegExp(`(?<![A-Za-z0-9])${named}(?![A-Za-z0-9_])`).test(report.text)))) {
        addComplaint(tool, { id: event.id, at: event.at, source: "agent impediment", work_item_id: report.work_item_id, issue: issueOf(report.work_item_id), text: report.text });
      }
    }
  }
  return complaintsOfTool;
}
function drillmasterPageView(events, toolNames, at) {
  const eventsUntilAt = at ? events.filter((event) => event.at <= at) : events;
  const state = foldState(eventsUntilAt);
  const issueOf = (workItemId) => state.workItems[workItemId]?.issue ?? workItemId;
  const tools = [...complaintsByTool(eventsUntilAt, toolNames)].map(([tool, complaints]) => ({ tool, heard: complaints.length, complaints: [...complaints].sort(newestFirst) }));
  tools.sort((a, b) => b.heard - a.heard || newestFirst(a.complaints[0], b.complaints[0]));
  const uncovered = (state.workflow ? marksOf(eventsUntilAt, state.workflow).marks : []).filter((mark) => mark.step_guid === null).map((mark, index) => {
    const said = mark.prompts.map((prompt) => `"${prompt}" `).join("");
    return { id: `uncovered#${index}`, at: mark.at, source: "a measure", work_item_id: mark.work_item_id, issue: issueOf(mark.work_item_id), text: `${mark.measure}: ${said}${mark.why}` };
  });
  return { tools, uncovered: uncovered.sort(newestFirst) };
}

// src/core/records.ts
var ITEM_KINDS = ["item_started", "item_resumed", "item_edited", "item_updated", "item_stopped", "item_abandoned", "item_delivered"];
var STAGING_KINDS = ["change_staged", "stage_rebased", "stage_handed_in", "stage_decided", "stage_dropped", "stage_noted", "stage_asked", "stage_ask_answered"];
var RECORD_KINDS = [
  ...ITEM_KINDS,
  "take_up_refused",
  "gate_submitted",
  "gate_verdict",
  "review_failed",
  "skip_requested",
  "skip_decided",
  "input_set",
  "labels_reported",
  "labels_checked",
  "labels_needed",
  "report",
  "post_mortem",
  "measures_judged",
  "owner_words",
  "agent_question",
  "agent_message",
  "tool_call",
  "owner_question",
  "tokens",
  "reviewer_call",
  "workflow_version",
  ...STAGING_KINDS,
  "retrospective",
  "complaint",
  "session"
];
var RECORD_GROUPS = {
  item: ITEM_KINDS,
  holding: ["item_stopped", "item_resumed", "take_up_refused"],
  skip: ["skip_requested", "skip_decided"],
  labels: ["labels_reported", "labels_checked", "labels_needed"],
  staging: STAGING_KINDS
};
var NAMED_ONLY_KINDS = ["tool_call", "tokens"];
var DERIVED_KINDS = /* @__PURE__ */ new Set(["owner_words", "agent_question", "complaint", "retrospective"]);
var STEP_KINDS = [
  "item_started",
  "item_updated",
  "item_stopped",
  "item_abandoned",
  "gate_submitted",
  "gate_verdict",
  "review_failed",
  "skip_requested",
  "skip_decided",
  "input_set",
  "labels_reported",
  "labels_checked",
  "labels_needed",
  "report",
  "owner_words",
  "agent_question",
  "agent_message",
  "tool_call",
  "owner_question",
  "tokens",
  "reviewer_call"
];
var SUM_KINDS = ["tokens", "reviewer_call"];
var FILTER_KINDS = {
  accepted: ["gate_verdict", "skip_decided", "labels_checked"],
  failed: ["tool_call", "reviewer_call"],
  rules: ["gate_submitted", "gate_verdict"],
  report_kinds: ["report"],
  roles: ["owner_words"],
  after_delivery: ["owner_words"],
  tools: ["tool_call", "complaint"],
  by: ["gate_verdict", "skip_decided", "input_set"],
  steps: STEP_KINDS
};
var COUNT_BY_KINDS = {
  rule: FILTER_KINDS.rules,
  tool: FILTER_KINDS.tools,
  report_kind: ["report"],
  review_kind: ["reviewer_call"],
  by: FILTER_KINDS.by,
  step: STEP_KINDS
};
var FULL_ONLY_FIELDS = /* @__PURE__ */ new Set(["output", "captures", "input", "ops"]);
var placeOf = (event) => event.step_guid ? { guid: event.step_guid } : typeof event.stage === "number" && typeof event.step === "number" ? { stage: event.stage, step: event.step } : void 0;
var positionOf2 = (position) => position.stage === null ? null : `${position.stage}.${position.step}`;
var artifactsOf = (artifacts) => (artifacts ?? []).map((artifact) => ({ name: artifact.name, path: artifact.path, media_type: artifact.media_type, bytes: artifact.bytes }));
var feedbackOf = (feedback) => feedback.map((entry) => ({ text: entry.text, refs: entry.refs.map((mention) => mention.ref) }));
var MAX_RECORDED_INPUT = 2e3;
var MAX_RECORDED_OUTPUT_LINES = 20;
var MAX_RECORDED_MESSAGE = 4e3;
var sessionOf = (event) => event.session_id ?? event.owner_session_id;
var projections = 0;
var cache = /* @__PURE__ */ new WeakMap();
function recordsOfEvent(event) {
  let records = cache.get(event);
  if (!records) {
    projections++;
    records = project(event);
    cache.set(event, records);
  }
  return records;
}
var EVENT_TYPES_OF_KIND = {
  item_started: ["work_item_started"],
  item_resumed: ["work_item_resumed"],
  item_edited: ["work_item_edited"],
  item_updated: ["work_item_updated"],
  item_stopped: ["work_item_stopped"],
  item_abandoned: ["work_item_abandoned"],
  item_delivered: ["work_item_delivered"],
  take_up_refused: ["take_up_refused"],
  gate_submitted: ["gate_submitted"],
  gate_verdict: ["gate_verdict"],
  review_failed: ["review_failed"],
  skip_requested: ["step_skip_requested"],
  skip_decided: ["step_skip_decided"],
  input_set: ["input_set"],
  labels_reported: ["labels_reported"],
  labels_checked: ["labels_checked"],
  labels_needed: ["labels_needed"],
  report: ["work_reported"],
  post_mortem: ["post_mortem_written"],
  measures_judged: ["measures_judged", "late_measures_judged", "post_mortem_written"],
  agent_message: ["work_trace"],
  tool_call: ["work_trace"],
  owner_question: ["owner_asked", "owner_commented", "owner_words_judged"],
  tokens: ["tokens_used"],
  reviewer_call: ["reviewer_used"],
  workflow_version: ["project_initialized", "workflow_changed"],
  change_staged: ["change_staged"],
  stage_rebased: ["stage_rebased"],
  stage_handed_in: ["stage_handed_in"],
  stage_decided: ["stage_decided"],
  stage_dropped: ["stage_dropped"],
  stage_noted: ["stage_noted"],
  stage_asked: ["stage_asked"],
  stage_ask_answered: ["stage_ask_answered"],
  session: ["session_registered", "session_bound"]
};
function project(event) {
  const head = (kind, fields, more = {}) => ({
    id: event.id,
    event_id: event.id,
    at: event.at,
    kind,
    item_ids: "work_item_id" in event && typeof event.work_item_id === "string" ? [event.work_item_id] : [],
    ...event.workflow_version !== void 0 ? { version: toSemver(event.workflow_version) } : {},
    ...sessionOf(event) ? { session: sessionOf(event) } : {},
    fields,
    facets: {},
    ...more
  });
  switch (event.type) {
    case "work_item_started":
      return [
        head("item_started", { key: event.key ?? null, title: event.title ?? event.issue, description: event.description ?? "", target_stage_guid: event.target_stage_guid ?? null, starts_at: positionOf2(event) }, { step: placeOf(event) })
      ];
    case "work_item_resumed":
      return [head("item_resumed", { took_over_from: event.took_over_from ?? null, target_stage_guid: event.target_stage_guid ?? null })];
    case "work_item_edited":
      return [head("item_edited", { changes: event.changes, why: event.why ?? "" })];
    case "work_item_updated":
      return [
        head("item_updated", { from_version: event.from_version, to_version: event.to_version, kept_step_guids: event.kept, resumes_at: positionOf2(event.resumes_at), done: event.done }, { version: toSemver(event.to_version), step: placeOf(event.resumes_at) })
      ];
    case "work_item_stopped":
      return [head("item_stopped", { why: event.why, implicit: event.implicit ?? null }, { step: placeOf(event) })];
    case "work_item_abandoned":
      return [head("item_abandoned", { why: event.why, quote: event.quote }, { step: placeOf(event) })];
    case "work_item_delivered":
      return [head("item_delivered", { summary: event.summary ?? "", ...event.pr ? { pr: event.pr } : {}, artifacts: artifactsOf(event.artifacts) })];
    case "take_up_refused":
      return [
        head(
          "take_up_refused",
          { tool: event.tool, named: event.key ?? event.work_item_id ?? null, held: event.held.work_item_id },
          { item_ids: [.../* @__PURE__ */ new Set([...event.work_item_id ? [event.work_item_id] : [], event.held.work_item_id])] }
        )
      ];
    case "gate_submitted":
      return [
        head(
          "gate_submitted",
          { gate: event.gate, text: event.text, self_check: event.self_check.map((check) => ({ rule: check.rule, accepted: check.accepted, evidence: check.evidence })), artifacts: artifactsOf(event.artifacts), capture_traces: event.capture_traces ?? [] },
          { step: placeOf(event), facets: { rules: event.self_check.map((check) => check.rule) } }
        )
      ];
    case "gate_verdict": {
      const rules = event.rule ? event.rule.split(", ") : [];
      const owners = event.by === "owner";
      return [
        head(
          "gate_verdict",
          { accepted: event.accepted, by: event.by, ...event.via ? { via: event.via } : {}, ...owners ? { step_rules: rules } : { rules }, why: event.why, next: positionOf2(event.next), done: event.done },
          { step: placeOf(event), facets: { ...owners ? {} : { rules }, accepted: event.accepted, by: event.by } }
        )
      ];
    }
    case "review_failed":
      return [head("review_failed", { error: event.error }, { step: placeOf(event) })];
    case "step_skip_requested":
      return [head("skip_requested", { decided_by: event.decided_by, why: event.why }, { step: placeOf(event) })];
    case "step_skip_decided":
      return [
        head("skip_decided", { accepted: event.accepted, by: event.by, ...event.via ? { via: event.via } : {}, why: event.why, next: positionOf2(event.next), done: event.done }, { step: placeOf(event), facets: { accepted: event.accepted, by: event.by } })
      ];
    case "input_set":
      return [
        head(
          "input_set",
          { name: event.name, value: event.value, explanation: event.explanation ?? "", by: event.by, goes_back: event.goes_back ? { to: positionOf2(event.goes_back.to), kept_step_guids: event.goes_back.kept } : null },
          { step: placeOf(event), facets: { by: event.by } }
        )
      ];
    case "labels_reported":
      return [head("labels_reported", { labels: event.labels.map((label) => ({ guid: label.guid, name: label.name, value: label.value })) }, { step: placeOf(event) })];
    case "labels_checked":
      return [
        head(
          "labels_checked",
          { labels: event.labels.map((label) => ({ guid: label.guid, name: label.name, value: label.value })), accepted: event.accepted, why: event.why, error: event.error ?? null },
          { step: placeOf(event), facets: { accepted: event.accepted }, ...event.work_item_id ? {} : event.key !== void 0 ? { join_key: event.key } : {} }
        )
      ];
    case "labels_needed":
      return [
        head(
          "labels_needed",
          { labels: event.labels.map((label) => ({ guid: label.guid, name: label.name })), needed_by: event.needed_by },
          { step: placeOf(event), ...event.work_item_id ? {} : event.key !== void 0 ? { join_key: event.key } : {} }
        )
      ];
    case "work_reported": {
      const fields = { report_kind: event.kind, text: event.text };
      for (const field of ["why", "chosen", "by", "asked", "answer"]) if (event[field] !== void 0) fields[field] = event[field];
      fields.artifacts = artifactsOf(event.artifacts);
      return [head("report", fields, { step: placeOf(event), facets: { report_kind: event.kind } })];
    }
    case "post_mortem_written":
      if (event.author === "drillmaster") return event.measured ? [head("measures_judged", measuredFields(event.measured, event.judged_through))] : [];
      return [head("post_mortem", { keep: feedbackOf(event.keep), change: feedbackOf(event.change) })];
    case "measures_judged":
      return [head("measures_judged", { ...measuredFields(event.measured ?? [], event.judged_through), ...event.error ? { error: event.error } : {} })];
    case "late_measures_judged":
      return [head("measures_judged", { ...measuredFields(event.measured, event.through), late: true })];
    case "work_trace":
      return traceRecords(event, head);
    case "owner_asked":
      return [head("owner_question", { asked: "drillmaster", questions: event.questions })];
    case "owner_commented":
      return [head("owner_question", { asked: "owner_comment", question: event.question, comment: event.comment }, askedOf([event.question]))];
    case "owner_words_judged":
      return [
        head(
          "owner_question",
          {
            asked: "owner_words_judged",
            judged: event.judged.map((judged) => ({ question: judged.question, last_words: judged.last_words, ...judged.undecided_why ? { undecided_why: judged.undecided_why } : {} })),
            ...event.error ? { error: event.error } : {}
          },
          askedOf(event.judged.map((judged) => judged.question))
        )
      ];
    case "tokens_used":
      return event.parts.map((part, index) => {
        const totals = totalsOf(part.usage);
        const stepGuid = part.step_guid;
        return head(
          "tokens",
          { transcript: event.transcript, closed: part.closed, first_at: part.first_at, last_at: part.last_at, tokens: totals.tokens, cost: totals.cost, lines: totals.lines.map((line) => ({ model: line.model, tokens: line.tokens, cost: line.cost })) },
          { id: index === 0 ? event.id : `${event.id}#tokens:${index + 1}`, item_ids: [part.work_item_id], ...stepGuid ? { step: { guid: stepGuid } } : {}, facets: { tokens: totals.tokens, cost: totals.cost } }
        );
      });
    case "reviewer_used": {
      const totals = totalsOf(event.usage);
      const stepGuid = event.step_guid;
      return [
        head(
          "reviewer_call",
          { review_kind: event.kind, failed: event.failed, unknown_attempts: event.unknown_attempts, tokens: totals.tokens, cost: totals.cost, lines: totals.lines.map((line) => ({ model: line.model, tokens: line.tokens, cost: line.cost })) },
          {
            item_ids: event.work_item_ids,
            ...event.work_item_ids.length === 0 && event.key !== void 0 ? { join_key: event.key } : {},
            ...stepGuid ? { step: { guid: stepGuid } } : {},
            facets: { failed: event.failed, review_kind: event.kind, tokens: totals.tokens, cost: totals.cost }
          }
        )
      ];
    }
    case "project_initialized":
      return [head("workflow_version", { version: event.workflow.version, reason: "the project was set up" }, { version: event.workflow.version })];
    case "workflow_changed":
      return [
        head(
          "workflow_version",
          {
            version: event.workflow.version,
            ...event.level ? { level: event.level } : {},
            reason: event.reason,
            note: event.staged?.note ?? null,
            staged_changes: (event.staged?.changes ?? []).map((change) => ({ change: change.change, purpose: change.purpose, open_items: change.open_items })),
            ...event.staged ? { hand_in: event.staged.hand_in } : {},
            go_through_step_guids: event.go_through ?? []
          },
          { version: event.workflow.version }
        )
      ];
    case "change_staged":
      return [
        head("change_staged", {
          edit: event.edit,
          ...event.n !== void 0 ? { n: event.n } : {},
          ...event.change !== void 0 ? { change: event.change } : {},
          ...event.purpose !== void 0 ? { purpose: event.purpose } : {},
          ...event.open_items ? { open_items: event.open_items } : {},
          on_version: event.on_version,
          ...event.quote !== void 0 ? { quote: event.quote } : {},
          ...event.ops ? { ops: event.ops } : {}
        })
      ];
    case "stage_rebased":
      return [head("stage_rebased", { on_version: event.version, ...event.ops ? { ops: event.ops } : {} })];
    case "stage_handed_in":
      return [head("stage_handed_in", { hand_in: event.hand_in, makes_version: event.version ?? null, review: event.review })];
    case "stage_decided":
      return [head("stage_decided", { hand_in: event.hand_in, approved: event.approved, quote: event.quote })];
    case "stage_dropped":
      return [head("stage_dropped", { quote: event.quote })];
    case "stage_noted":
      return [head("stage_noted", { note: event.note })];
    case "stage_asked":
      return [head("stage_asked", { ask: event.ask, edit: { action: event.staging.action, ...event.staging.n !== void 0 ? { n: event.staging.n } : {}, ...event.staging.change !== void 0 ? { change: event.staging.change } : {}, ...event.staging.purpose !== void 0 ? { purpose: event.staging.purpose } : {} }, on_version: event.on_version })];
    case "stage_ask_answered":
      return [head("stage_ask_answered", { ask: event.ask, quote: event.quote })];
    case "session_registered":
      return [head("session", { what: "registered", source: event.source })];
    case "session_bound":
      return [head("session", { what: "bound" })];
    default:
      return [];
  }
}
var ITEM_QUESTION_KEY = /^(owner_gate|step_skip|item_abandon) (\S+)(?: (\d+)\.(\d+))?/;
function askedOf(keys) {
  const named = keys.flatMap((key) => {
    const match = ITEM_QUESTION_KEY.exec(key);
    if (!match) return [];
    const stage = match[3] === void 0 ? void 0 : Number(match[3]);
    return [{ item: match[2], ...stage !== void 0 ? { stage, step: Number(match[4]) } : {} }];
  });
  if (!named.length) return {};
  const items = [...new Set(named.map((entry) => entry.item))];
  const places = [...new Set(named.filter((entry) => entry.stage !== void 0).map((entry) => `${entry.item} ${entry.stage}.${entry.step}`))];
  const only = items.length === 1 && places.length === 1 && named.every((entry) => entry.stage !== void 0) ? named[0] : void 0;
  return { asked: { items, ...only ? { place: { item: only.item, stage: only.stage, step: only.step } } : {} } };
}
function measuredFields(measured, through) {
  return {
    measures: measured.map((judgement) => ({ measure: judgement.measure, occurrences: judgement.occurrences.map((occurrence) => ({ step_guid: occurrence.step_guid, events: occurrence.events, why: occurrence.why })) })),
    ...through ? { judged_through: through } : {}
  };
}
function traceRecords(event, head) {
  if (event.hook === "Stop" && event.agent_message !== void 0) {
    const cutWhenRecorded = event.agent_message.length === MAX_RECORDED_MESSAGE + 3 && event.agent_message.endsWith("...");
    return [head("agent_message", { message: event.agent_message, ...cutWhenRecorded ? { message_cut: true } : {} }, { step: placeOf(event) })];
  }
  if (!FINISHED_CALL_HOOKS.has(event.hook) || !event.tool) return [];
  const failed = event.error === true || event.hook === "PostToolUseFailure";
  const tool = shownToolName(event.tool);
  const fields = { tool, did: "", failed };
  if (event.exit_code !== void 0) fields.exit_code = event.exit_code;
  if (event.input !== void 0) fields.input = event.input;
  if (event.output !== void 0) fields.output = event.output;
  if (event.captures?.length) fields.captures = event.captures.map((capture) => ({ name: capture.name, lines: capture.lines, fields: capture.fields }));
  if (event.input !== void 0 && event.input.length === MAX_RECORDED_INPUT + 3 && event.input.endsWith("...")) fields.input_cut = true;
  if (event.output !== void 0 && (event.output.startsWith("...") || event.output.split(/\r?\n/).length >= MAX_RECORDED_OUTPUT_LINES)) fields.output_tail = true;
  if (event.output_may_be_shortened) fields.output_may_be_shortened = true;
  if (event.capture_found_nothing?.length) fields.capture_found_nothing = event.capture_found_nothing;
  return [head("tool_call", fields, { step: gateCallStep(event) ?? placeOf(event), facets: { tool, failed } })];
}
function gateCallStep(event) {
  if (!GATE_TOOL_NAME.test(event.tool ?? "") || !event.input) return void 0;
  try {
    const named = JSON.parse(event.input).step;
    if (typeof named !== "string") return void 0;
    const match = /^(?:step\s+)?(\d+)\.(\d+)$/.exec(named.trim());
    return match ? { stage: Number(match[1]), step: Number(match[2]), resolve: true } : void 0;
  } catch {
    return void 0;
  }
}
function derivedRecords(kind, events, state, toolNames) {
  switch (kind) {
    case "owner_words":
      return ownerWordsRecords(events, state);
    case "agent_question":
      return agentQuestionRecords(events);
    case "complaint":
      return complaintRecords(events, toolNames);
    case "retrospective":
      return retrospectiveRecords(events, state);
    default:
      return [];
  }
}
var traceHead = (event) => ({
  at: event.at,
  event_id: event.id,
  ...event.workflow_version !== void 0 ? { version: toSemver(event.workflow_version) } : {},
  session: event.session_id,
  ...placeOf(event) ? { step: placeOf(event) } : {}
});
function ownerWordsRecords(events, state) {
  const traces = new Map(events.flatMap((event) => event.type === "work_trace" ? [[event.id, event]] : []));
  const records = ownerInputsOf(events).map((input) => {
    const trace = traces.get(input.event_id);
    return {
      id: input.event_id,
      kind: "owner_words",
      item_ids: input.work_item_id ? [input.work_item_id] : [],
      ...traceHead(trace),
      fields: { words: input.prompt, role: input.role, after_delivery: input.after_delivery, changed_work_after: input.changed_work_after },
      facets: { role: input.role, after_delivery: input.after_delivery }
    };
  });
  const drillmasterQuestions = new Set(Object.values(state.ownerAsked).flat());
  const closings = firstClosingOf(events);
  const deliveredAt = /* @__PURE__ */ new Map();
  for (const event of events) if (event.type === "work_item_delivered" && deliveryCounts(closings, event)) deliveredAt.set(event.work_item_id, event.at);
  for (const event of events) {
    if (event.type !== "work_trace" || !event.answers?.length) continue;
    event.answers.forEach((answer, index) => {
      const role = drillmasterQuestions.has(answer.question) ? "drillmaster_answer" : "answer";
      const delivered = event.work_item_id ? deliveredAt.get(event.work_item_id) : void 0;
      const afterDelivery = delivered !== void 0 && event.at > delivered;
      records.push({
        id: `${event.id}#owner_words:${index + 1}`,
        kind: "owner_words",
        item_ids: event.work_item_id ? [event.work_item_id] : [],
        ...traceHead(event),
        fields: { words: answer.answer, ...answer.notes ? { notes: answer.notes } : {}, role, after_delivery: afterDelivery, question: answer.question },
        facets: { role, after_delivery: afterDelivery }
      });
    });
  }
  return records;
}
var ASK_USER_QUESTION = /(?:^|__)AskUserQuestion$/;
function agentQuestionRecords(events) {
  const preByToolUse = /* @__PURE__ */ new Map();
  const records = [];
  for (const event of events) {
    if (event.type !== "work_trace" || !ASK_USER_QUESTION.test(event.tool ?? "")) continue;
    if (event.hook === "PreToolUse") {
      if (event.tool_use_id) preByToolUse.set(event.tool_use_id, event);
      continue;
    }
    if (event.hook !== "PostToolUse" || !event.asked?.length) continue;
    const pre = event.tool_use_id ? preByToolUse.get(event.tool_use_id) : void 0;
    const agentAnswers = pre?.agent_answers ?? event.agent_answers ?? [];
    records.push({
      id: pre ? pre.id : `${event.id}#agent_question:1`,
      kind: "agent_question",
      item_ids: event.work_item_id ? [event.work_item_id] : [],
      ...traceHead(event),
      event_id: pre?.id ?? event.id,
      fields: {
        questions: event.asked.map((asked) => ({ question: asked.question, options: asked.options })),
        agent_answers: agentAnswers.map((answer) => ({ question: answer.question, answer: answer.answer, by: "agent" }))
      },
      facets: {}
    });
  }
  return records;
}
function complaintRecords(events, toolNames) {
  const byId = new Map(events.map((event) => [event.id, event]));
  const counts = /* @__PURE__ */ new Map();
  const records = [];
  const all = [...complaintsByTool(events, toolNames).entries()].flatMap(([tool, complaints]) => complaints.map((complaint) => ({ tool, complaint })));
  all.sort((a, b) => a.complaint.at.localeCompare(b.complaint.at) || a.complaint.id.localeCompare(b.complaint.id) || a.tool.localeCompare(b.tool));
  for (const { tool, complaint } of all) {
    const eventId = complaint.id.split("#")[0];
    const event = byId.get(eventId);
    const n = (counts.get(eventId) ?? 0) + 1;
    counts.set(eventId, n);
    records.push({
      id: `${eventId}#complaint:${n}`,
      event_id: eventId,
      at: complaint.at,
      kind: "complaint",
      item_ids: complaint.work_item_id ? [complaint.work_item_id] : [],
      ...event?.workflow_version !== void 0 ? { version: toSemver(event.workflow_version) } : {},
      ...event && sessionOf(event) ? { session: sessionOf(event) } : {},
      fields: { tool, source: complaint.source, text: complaint.text },
      facets: { tool }
    });
  }
  return records;
}
function retrospectiveRecords(events, state) {
  let previousAt = null;
  const records = [];
  const ran = events.filter((event) => event.type === "retrospective_ran").sort((a, b) => a.at.localeCompare(b.at));
  for (const event of ran) {
    if (event.summary !== void 0) {
      const noted = state.retros[event.retro_id]?.noted;
      records.push({
        id: event.id,
        event_id: event.id,
        at: event.at,
        kind: "retrospective",
        item_ids: [],
        ...event.workflow_version !== void 0 ? { version: toSemver(event.workflow_version) } : {},
        ...sessionOf(event) ? { session: sessionOf(event) } : {},
        fields: {
          retro_id: event.retro_id,
          window: { from: previousAt, to: event.at },
          work_item_ids: event.work_items,
          summary: event.summary,
          analysis: noted?.analysis ?? null,
          proposals: noted ? feedbackOf(noted.proposals) : []
        },
        facets: {}
      });
    }
    previousAt = event.at;
  }
  return records;
}
function stepLabelOf(place, version, versionsNewestFirst) {
  if (place.guid) {
    for (const candidate of [...version ? [version] : [], ...versionsNewestFirst]) {
      const ref2 = refOfGuid(candidate, place.guid);
      if (ref2?.kind === "step") return `${ref2.name} ${ref2.title}`;
    }
    return null;
  }
  if (place.stage === void 0 || place.step === void 0) return null;
  const numbers = `${place.stage}.${place.step}`;
  const guid = place.resolve && version ? stepGuidAt(version, place.stage, place.step) : void 0;
  const ref = guid ? refOfGuid(version, guid) : void 0;
  return ref ? `${ref.name} ${ref.title}` : numbers;
}
var joinedItemOf = (events, index, key) => itemJoiningStartRecord(events, index, key);

// src/core/logQuery.ts
var ANSWER_LIMIT = 4e4;
var TEXT_LIMIT = 500;
var FULL_TEXT_LIMIT = 8e3;
var DEFAULT_LIMIT2 = 30;
var MAX_LIMIT2 = 200;
var MAX_COUNT_ROWS = 200;
var COUNT_BY = ["kind", "item", "step", "rule", "version", "session", "tool", "day", "report_kind", "review_kind", "by"];
var DECIDERS = ["agent", "drillmaster", "owner", "condition"];
var OWNER_WORD_ROLES = ["start", "resume", "retrospective", "decision", "stop", "input", "answer", "drillmaster_answer"];
var QueryRefused = class extends Error {
};
var refuse = (message) => {
  throw new QueryRefused(message);
};
var FILTER_KEYS = ["kinds", "ids", "items", "item_less", "steps", "rules", "versions", "sessions", "retro", "retro_items", "roles", "after_delivery", "from", "to", "text", "accepted", "failed", "report_kinds", "tools", "by", "view", "count_by", "sum", "sort_by", "newest_first"];
var hashOf = (query) => createHash("sha256").update(JSON.stringify(FILTER_KEYS.map((key) => [key, query[key] ?? null]))).digest("base64url").slice(0, 16);
var encodeCursor = (cursor) => Buffer.from(JSON.stringify(cursor)).toString("base64url");
function decodeCursor(next, query) {
  let cursor;
  try {
    cursor = JSON.parse(Buffer.from(next, "base64url").toString("utf8"));
  } catch {
    return refuse("`next` is not a cursor query_logs gave: pass the `next` of the answer before, with the same filters.");
  }
  if (typeof cursor?.hash !== "string" || !cursor.bound || !cursor.after) refuse("`next` is not a cursor query_logs gave: pass the `next` of the answer before, with the same filters.");
  if (cursor.hash !== hashOf(query)) refuse("`next` belongs to a query with other filters: pass the same filters as for the first page, or leave `next` out to start again.");
  return cursor;
}
var inBound = (bound) => {
  const ids = new Set(bound.ids);
  return (event) => event.at < bound.at || event.at === bound.at && ids.has(event.id);
};
function boundOf(events) {
  let at = "";
  for (const event of events) if (event.at > at) at = event.at;
  return { at, ids: events.filter((event) => event.at === at).map((event) => event.id) };
}
var derivedBuilds = 0;
var derivedCache = /* @__PURE__ */ new WeakMap();
function derivedOf(log, kind, bound, eventsInBound) {
  let byKey = derivedCache.get(log.events);
  if (!byKey) derivedCache.set(log.events, byKey = /* @__PURE__ */ new Map());
  const key = `${kind}|${bound.at}|${bound.ids.join(",")}`;
  let records = byKey.get(key);
  if (!records) {
    derivedBuilds++;
    records = derivedRecords(kind, eventsInBound(), log.state, log.toolNames);
    byKey.set(key, records);
  }
  return records;
}
var SHOWN_NAMES = { target_stage_guid: "target_stage", kept_step_guids: "kept_steps", go_through_step_guids: "go_through_steps", work_item_ids: "work_items" };
function queryLog(log, query) {
  const view = query.view ?? "records";
  if (query.retro !== void 0 && (query.from !== void 0 || query.to !== void 0)) refuse("`retro` is a time window of its own: leave out `from` and `to` with it, or use them without `retro`.");
  if (view !== "counts" && (query.count_by !== void 0 || query.sum !== void 0)) refuse('`count_by` and `sum` go with view "counts".');
  if (view === "counts" && query.count_by === void 0) refuse(`view "counts" needs \`count_by\`: one of ${COUNT_BY.join(", ")}.`);
  if (view !== "measures" && query.sort_by !== void 0) refuse('`sort_by` goes with view "measures".');
  if (query.from !== void 0 && Number.isNaN(Date.parse(query.from))) refuse(`\`from\` is no time: give an ISO time, e.g. "2026-11-09T10:00:00Z".`);
  if (query.to !== void 0 && Number.isNaN(Date.parse(query.to))) refuse(`\`to\` is no time: give an ISO time, e.g. "2026-11-09T10:00:00Z".`);
  if (query.from !== void 0 && query.to !== void 0 && Date.parse(query.from) >= Date.parse(query.to)) refuse("`from` must be before `to`: `from` is exclusive and `to` inclusive, so a window from a time to itself holds nothing.");
  if (query.item_less === true && query.items !== void 0) refuse("`items` and `item_less: true` exclude each other: `item_less` keeps only records of no work item.");
  if (query.item_less === true && query.retro_items !== void 0) refuse("`retro_items` and `item_less: true` exclude each other: `retro_items` keeps only records of work items.");
  for (const key of LIST_FILTERS) if (Array.isArray(query[key]) && query[key].length === 0) refuse(`\`${key}\` is an empty list: give at least one entry, or leave \`${key}\` out.`);
  if (query.text !== void 0 && !query.text.trim()) refuse("`text` has no words: give words to find, or leave `text` out.");
  for (const value of query.by ?? []) if (!DECIDERS.includes(value)) refuse(`There is no decider "${value}". \`by\` takes: ${DECIDERS.join(", ")}.`);
  const cursor = query.next !== void 0 ? decodeCursor(query.next, query) : void 0;
  const bound = cursor?.bound ?? boundOf(log.events);
  const isInBound = inBound(bound);
  let eventsInBoundCache;
  const eventsInBound = () => eventsInBoundCache ??= log.events.filter(isInBound);
  const context = contextOf(log);
  const window = windowOf(log, query);
  const itemFilter = itemsOf(log, query);
  if (view === "measures") return measuresView(log, query, context, window, itemFilter, bound, cursor, eventsInBound);
  for (const role of query.roles ?? []) if (!OWNER_WORD_ROLES.includes(role)) refuse(`There is no role "${role}" of Owner's words. Roles: ${OWNER_WORD_ROLES.join(", ")}.`);
  for (const kind of query.report_kinds ?? []) if (!REPORT_KINDS.includes(kind)) refuse(`There is no report kind "${kind}". Report kinds: ${REPORT_KINDS.join(", ")}.`);
  checkVersions(log, query.versions);
  checkSessions(log, query.sessions);
  const stepMatch = stepMatcherOf(log, query.steps);
  checkRules(log, query.rules);
  const named = query.kinds ? expandKinds(query.kinds) : void 0;
  const { kinds, leftOutKinds, sumKinds } = kindsOf(query, named);
  const tools = query.tools?.map((tool) => currentToolName(tool.replace(/^mcp__.*?__/, "")));
  if (tools) {
    const called = toolsCalledOf(eventsInBound());
    const unknown2 = tools.filter((tool) => !called.has(tool));
    if (unknown2.length) refuse(`No call of ${unknown2.map((tool) => `"${tool}"`).join(", ")} is recorded. The tools that were called: ${[...called].sort().join(", ") || "none"}.`);
  }
  const wordsOf = query.text?.toLowerCase().split(/\s+/).filter(Boolean);
  const ids = query.ids ? new Set(query.ids) : void 0;
  const matches = (base, itemIds, stepBase = base) => {
    if (ids && !ids.has(base.id) && !ids.has(base.event_id)) return void 0;
    if (!window(base.at)) return void 0;
    if (itemFilter && !itemIds.some((id) => itemFilter.has(id))) return void 0;
    if (query.item_less && itemIds.length > 0) return void 0;
    if (query.versions && !(base.version && query.versions.includes(base.version))) return void 0;
    if (query.sessions && !(base.session && query.sessions.includes(base.session))) return void 0;
    if (query.rules && !(base.facets.rules ?? []).some((rule) => query.rules.includes(rule))) return void 0;
    if (query.accepted !== void 0 && base.facets.accepted !== query.accepted) return void 0;
    if (query.failed !== void 0 && base.facets.failed !== query.failed) return void 0;
    if (query.report_kinds && !(base.facets.report_kind && query.report_kinds.includes(base.facets.report_kind))) return void 0;
    if (query.roles && !(base.facets.role && query.roles.includes(base.facets.role))) return void 0;
    if (query.after_delivery !== void 0 && base.facets.after_delivery !== query.after_delivery) return void 0;
    if (tools && !(base.facets.tool && tools.includes(base.facets.tool))) return void 0;
    if (query.by && !(base.facets.by && query.by.includes(base.facets.by))) return void 0;
    const step = context.stepOf(stepBase);
    if (stepMatch && !stepMatch(step)) return void 0;
    if (wordsOf?.length) {
      const text = textOf(base.fields).toLowerCase();
      if (!wordsOf.every((word) => text.includes(word))) return void 0;
      const matchedIn = Object.entries(base.fields).filter(([, value]) => {
        const fieldText = textOf(value).toLowerCase();
        return wordsOf.some((word) => fieldText.includes(word));
      }).map(([key]) => SHOWN_NAMES[key] ?? key);
      return { base, itemIds, step, matchedIn };
    }
    return { base, itemIds, step };
  };
  const matched = [];
  const leftOut = {};
  const plainKinds = new Set([...kinds, ...leftOutKinds].filter((kind) => !DERIVED_KINDS.has(kind)));
  const eventTypes = new Set([...plainKinds].flatMap((kind) => EVENT_TYPES_OF_KIND[kind] ?? []));
  const events = eventsInBound();
  events.forEach((event, index) => {
    if (!eventTypes.has(event.type) || !window(event.at)) return;
    if (ids && !ids.has(event.id) && ![...ids].some((id) => id.startsWith(`${event.id}#`))) return;
    for (const base of recordsOfEvent(event)) {
      if (!plainKinds.has(base.kind)) continue;
      let itemIds = base.join_key !== void 0 ? [...base.item_ids, ...[joinedItemOf(events, index, base.join_key)].filter((id) => id !== void 0)] : base.item_ids;
      let stepBase = base;
      if (base.asked) {
        itemIds = [.../* @__PURE__ */ new Set([...base.item_ids, ...base.asked.items.filter((id) => log.state.workItems[id] !== void 0)])];
        const place = base.asked.place;
        if (place && log.state.workItems[place.item]) stepBase = { step: { stage: place.stage, step: place.step, resolve: true }, version: itemVersionAt(events, index, place.item) };
      }
      const match = matches(base, itemIds, stepBase);
      if (!match) continue;
      if (kinds.has(base.kind)) matched.push(match);
      else leftOut[base.kind] = (leftOut[base.kind] ?? 0) + 1;
    }
  });
  for (const kind of kinds) {
    if (!DERIVED_KINDS.has(kind)) continue;
    for (const base of derivedOf(log, kind, bound, eventsInBound)) {
      const match = matches(base, base.item_ids);
      if (match) matched.push(match);
    }
  }
  const order = (a, b) => a.base.at.localeCompare(b.base.at) || a.base.id.localeCompare(b.base.id);
  matched.sort(query.newest_first ? (a, b) => order(b, a) : order);
  const counts_by_kind = {};
  for (const match of matched) counts_by_kind[match.base.kind] = (counts_by_kind[match.base.kind] ?? 0) + 1;
  const head = {
    total: matched.length,
    ...view === "records" ? { counts_by_kind } : {},
    ...Object.keys(leftOut).length || leftOutKinds.length ? { left_out: Object.fromEntries(leftOutKinds.map((kind) => [kind, leftOut[kind] ?? 0])) } : {},
    as_of: bound.at,
    ...ids ? { not_records: notRecordsOf(log, [...ids], matched, events) } : {}
  };
  if (view === "counts") return { ...head, ...countsOf2(matched, query.count_by, query.sum, sumKinds, context, query.newest_first === true) };
  const startAt = cursor ? matched.findIndex((match) => query.newest_first ? order(match, afterOf(cursor)) < 0 : order(match, afterOf(cursor)) > 0) : 0;
  const rest = startAt < 0 ? [] : matched.slice(startAt);
  const limit = Math.min(query.limit ?? DEFAULT_LIMIT2, MAX_LIMIT2);
  const out = rest.slice(0, limit).map((match) => context.out(match, query.full === true));
  const page = fitPage(head, out);
  const last = rest[page.records.length - 1];
  const more = rest.length > page.records.length;
  return {
    ...head,
    records: page.records,
    ...page.stoppedForSize ? { note: `This page stopped at ${page.records.length} records to stay under ${ANSWER_LIMIT} characters; \`next\` reads on.` } : {},
    ...more && last ? { next: encodeCursor({ hash: hashOf(query), bound, after: { at: last.base.at, id: last.base.id } }) } : {}
  };
}
function itemVersionAt(events, index, workItemId) {
  for (let i = index; i >= 0; i--) {
    const event = events[i];
    if (event.type === "work_item_updated" && event.work_item_id === workItemId) return toSemver(event.to_version);
    if (event.type === "work_item_started" && event.work_item_id === workItemId) return toSemver(event.workflow_version);
  }
  return void 0;
}
var afterOf = (cursor) => {
  const after = cursor.after;
  return { base: { at: after.at, id: after.id }, itemIds: [], step: null };
};
var FACET_FILTERS = ["accepted", "failed", "rules", "report_kinds", "roles", "after_delivery", "tools", "by"];
var LIST_FILTERS = ["kinds", "ids", "items", "steps", "rules", "versions", "sessions", "roles", "report_kinds", "tools", "by"];
var carries = (name, kinds) => `\`${name}\` (${kinds.join(", ")})`;
function kindsOf(query, named) {
  const facets = FACET_FILTERS.filter((filter) => query[filter] !== void 0);
  const narrowing = [...facets, ...query.steps !== void 0 ? ["steps"] : []];
  const described = (names) => names.map((name) => carries(name, FILTER_KINDS[name])).join(" and ");
  let kinds;
  let left;
  let leftOutKinds = [];
  if (named) {
    kinds = named;
    left = named.filter((kind) => narrowing.every((filter) => FILTER_KINDS[filter].includes(kind)));
    if (!left.length) refuse(`No asked kind carries ${described(narrowing)}${narrowing.length > 1 ? " together" : ""}. Asked: ${named.join(", ")}.`);
  } else if (query.ids !== void 0) {
    kinds = left = [...RECORD_KINDS];
  } else if (query.count_by !== void 0 && query.count_by !== "step" && COUNT_BY_KINDS[query.count_by] && !facets.length && query.sum === void 0) {
    kinds = [...COUNT_BY_KINDS[query.count_by]];
    left = kinds.filter((kind) => narrowing.every((filter) => FILTER_KINDS[filter].includes(kind)));
    if (!left.length) refuse(`No kind carries ${carries(`count_by: "${query.count_by}"`, kinds)} and ${described(narrowing)} together.`);
  } else if (facets.length || query.sum !== void 0) {
    const wanted = [...facets.map((filter) => FILTER_KINDS[filter]), ...query.sum !== void 0 ? [SUM_KINDS] : []];
    kinds = RECORD_KINDS.filter((kind) => wanted.every((list) => list.includes(kind)));
    if (!kinds.length) refuse(`No kind carries ${[described(facets), ...query.sum !== void 0 ? [carries("sum", SUM_KINDS)] : []].filter(Boolean).join(" and ")} together.`);
    left = kinds.filter((kind) => narrowing.every((filter) => FILTER_KINDS[filter].includes(kind)));
  } else {
    kinds = RECORD_KINDS.filter((kind) => !NAMED_ONLY_KINDS.includes(kind));
    left = kinds;
    leftOutKinds = NAMED_ONLY_KINDS;
  }
  const sumKinds = left.filter((kind) => SUM_KINDS.includes(kind));
  if (query.sum !== void 0 && !sumKinds.length) refuse(`No asked kind carries ${carries("sum", SUM_KINDS)}: it adds up their tokens or cost. Asked: ${kinds.join(", ")}.`);
  const countKinds = query.count_by !== void 0 ? COUNT_BY_KINDS[query.count_by] : void 0;
  if (countKinds && !left.some((kind) => countKinds.includes(kind))) refuse(`No asked kind carries ${carries(`count_by: "${query.count_by}"`, countKinds)}. Asked: ${left.join(", ")}.`);
  return { kinds: new Set(kinds), leftOutKinds, sumKinds };
}
function expandKinds(names) {
  return [
    ...new Set(
      names.flatMap((name) => {
        if (RECORD_GROUPS[name]) return [...RECORD_GROUPS[name]];
        if (RECORD_KINDS.includes(name)) return [name];
        return refuse(`There is no record kind "${name}". Kinds: ${RECORD_KINDS.join(", ")}. Groups: ${Object.entries(RECORD_GROUPS).map(([group, kinds]) => `${group} (${kinds.join(", ")})`).join("; ")}.`);
      })
    )
  ];
}
function textOf(value) {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(textOf).join("\n");
  if (value && typeof value === "object") return Object.values(value).map(textOf).join("\n");
  return "";
}
function windowOf(log, query) {
  if (query.retro !== void 0) {
    const { from: from2, to: to2 } = retroWindowOf(log, query.retro);
    return (at) => (from2 === null || at > from2) && at <= to2;
  }
  const from = query.from !== void 0 ? new Date(query.from).toISOString() : void 0;
  const to = query.to !== void 0 ? new Date(query.to).toISOString() : void 0;
  return (at) => (from === void 0 || at > from) && (to === void 0 || at <= to);
}
function retrospectivesOf(log) {
  return log.events.filter((event) => event.type === "retrospective_ran");
}
function retroOf(log, retroId) {
  const all = retrospectivesOf(log);
  const retro = all.find((event) => event.retro_id === retroId && event.summary !== void 0);
  if (!retro) {
    const known = all.filter((event) => event.summary !== void 0).map((event) => `${event.retro_id} (${event.at})`);
    refuse(`There is no retrospective ${retroId} with a summary (one from before 0.24 has none). ${known.length ? `The retrospectives: ${known.join(", ")}.` : "There is none yet."}`);
  }
  return { retro, all };
}
function retroWindowOf(log, retroId) {
  const { retro, all } = retroOf(log, retroId);
  const before = all.filter((event) => event.at < retro.at).map((event) => event.at).sort().at(-1) ?? null;
  return { from: before, to: retro.at };
}
function itemsOf(log, query) {
  let kept;
  if (query.items) {
    const items = Object.values(log.state.workItems);
    kept = new Set(
      query.items.flatMap((wanted) => {
        const found = items.filter((item) => item.work_item_id === wanted || item.key !== null && sameKey(item.key, wanted));
        if (found.length) return found.map((item) => item.work_item_id);
        const recent = [...items].sort((a, b) => b.started_at.localeCompare(a.started_at)).slice(0, 30);
        return refuse(`There is no work item "${wanted}". ${recent.length ? `The latest: ${recent.map((item) => item.key ? `${item.key} (${item.work_item_id})` : item.work_item_id).join(", ")}${items.length > recent.length ? `, and ${items.length - recent.length} more (work_item_find finds them)` : ""}.` : "There are no work items yet."}`);
      })
    );
  }
  if (query.retro_items !== void 0) {
    const { retro } = retroOf(log, query.retro_items);
    const ofRetro = new Set(retro.work_items);
    kept = kept ? new Set([...kept].filter((id) => ofRetro.has(id))) : ofRetro;
  }
  return kept;
}
function checkVersions(log, versions) {
  if (!versions) return;
  const known = log.state.versions.map((version) => version.version);
  for (const version of versions) if (!known.includes(version)) refuse(`There is no workflow version ${version}. The versions: ${known.join(", ")}.`);
}
function checkSessions(log, sessions) {
  if (!sessions) return;
  const lastAt = /* @__PURE__ */ new Map();
  for (const event of log.events) if (event.session_id) lastAt.set(event.session_id, event.at);
  for (const session of sessions) {
    if (lastAt.has(session)) continue;
    const latest = [...lastAt.entries()].sort((a, b) => b[1].localeCompare(a[1])).slice(0, 10).map(([id]) => id);
    refuse(`No event of session ${session} is recorded. ${latest.length ? `The latest sessions: ${latest.join(", ")}.` : "No session is recorded yet."}`);
  }
}
function checkRules(log, rules) {
  if (!rules) return;
  const known = new Set(log.state.versions.flatMap((version) => version.policies.flatMap((policy) => policy.rules.map((rule) => `${policy.name} ${rule.id}`))));
  for (const event of log.events) {
    if (event.type === "gate_verdict" && event.rule) for (const rule of event.rule.split(", ")) known.add(rule);
    if (event.type === "gate_submitted") for (const check of event.self_check) known.add(check.rule);
  }
  for (const rule of rules) {
    if (known.has(rule)) continue;
    const latest = log.state.workflow?.policies.flatMap((policy) => policy.rules.map((entry) => `${policy.name} ${entry.id}`)) ?? [];
    refuse(`There is no rule "${rule}". Rules are named "<policy> <id>", e.g. "pr 1.1". ${latest.length ? `The latest workflow's rules: ${latest.join(", ")}.` : "The latest workflow has no rules."}`);
  }
}
function stepMatcherOf(log, steps) {
  if (!steps) return void 0;
  const all = log.state.versions.flatMap((version) => version.stages.flatMap((stage) => stage.steps.map((step) => ({ numbers: `${stage.n}.${step.n}`, name: step.name.toLowerCase() }))));
  const wanted = steps.map((step) => step.trim().replace(/^step\s+/i, ""));
  for (const step of wanted) {
    if (step === "0.1" || all.some((known) => known.numbers === step || known.name === step.toLowerCase())) continue;
    const latest = log.state.workflow?.stages.flatMap((stage) => stage.steps.map((entry) => `${stage.n}.${entry.n} ${entry.name}`)) ?? [];
    refuse(`No workflow version has a step "${step}". The latest version's steps: ${latest.join("; ") || "none"}; "0.1" is the built-in step.`);
  }
  return (label) => {
    if (label === null) return false;
    const space = label.indexOf(" ");
    const numbers = space < 0 ? label : label.slice(0, space);
    const name = space < 0 ? "" : label.slice(space + 1).toLowerCase();
    return wanted.some((step) => step === numbers || step.toLowerCase() === name);
  };
}
function toolsCalledOf(events) {
  const called = /* @__PURE__ */ new Set();
  for (const event of events) for (const base of event.type === "work_trace" ? recordsOfEvent(event) : []) if (base.facets.tool) called.add(base.facets.tool);
  return called;
}
function notRecordsOf(log, ids, matched, events) {
  const found = new Set(matched.flatMap((match) => [match.base.id, match.base.event_id]));
  const byId = new Map(log.events.map((event) => [event.id, event]));
  return ids.flatMap((id) => {
    if (found.has(id)) return [];
    const event = byId.get(id.split("#")[0]);
    if (!event) return [{ id, why: "no such event" }];
    if (!events.includes(event)) return [{ id, why: "recorded after this walk began (see as_of)" }];
    if (id.includes("#")) return [{ id, why: "no such record of the event (or other filters left it out)" }];
    return [{ id, why: whyNoRecord(event) }];
  });
}
var LEGACY_TYPES = /* @__PURE__ */ new Set(["retrospective_planned", "plan_decided", "owner_decided", "complaints_grouped", "owner_inputs_judged", "friction_placed"]);
function whyNoRecord(event) {
  if (LEGACY_TYPES.has(event.type)) return "a legacy record";
  if (event.type === "retrospective_ran" && event.summary === void 0) return "a legacy record (a retrospective from before 0.24)";
  if (event.type === "post_mortem_written" && event.author === "drillmaster") return "a legacy record (Drillmaster's post mortem; its judged measures, if any, are a measures_judged record)";
  if (event.type === "work_trace") {
    if (event.hook === "PreToolUse") return "a PreToolUse trace: the call's record is its PostToolUse trace's tool_call";
    return `a ${event.hook} trace, which gives no record of its own`;
  }
  if (event.type === "session_transcript") return "an internal record (a transcript path on one machine)";
  return "its record is not among the kinds asked for, or other filters left it out";
}
function contextOf(log) {
  const versionDocs = new Map(log.state.versions.map((version) => [version.version, version]));
  const newestFirst2 = [...log.state.versions].reverse();
  const stepLabels = /* @__PURE__ */ new Map();
  const projectDir = log.events.find((event) => event.type === "project_initialized")?.dir ?? "";
  const ignored = new Map(log.state.ignoredStaging.map((entry) => [entry.event, entry.why]));
  const versionIndex = new Map(log.state.versions.map((version, index) => [version.version, index]));
  const itemLabel = (id) => {
    const item = log.state.workItems[id];
    return item?.key ? `${item.key} (${id})` : id;
  };
  const stepOf3 = (base) => {
    if (!base.step) return null;
    const key = `${base.version ?? ""}|${base.step.guid ?? `${base.step.stage}.${base.step.step}`}|${base.step.resolve ? 1 : 0}`;
    if (!stepLabels.has(key)) stepLabels.set(key, stepLabelOf(base.step, base.version ? versionDocs.get(base.version) : void 0, newestFirst2));
    return stepLabels.get(key) ?? null;
  };
  const guidLabel = (guid, version) => stepOf3({ step: { guid }, version }) ?? guid;
  const stageLabel = (guid, version) => {
    for (const doc of [...version && versionDocs.get(version) ? [versionDocs.get(version)] : [], ...newestFirst2]) {
      const stage = doc.stages.find((candidate) => candidate.guid === guid);
      if (stage) return `${stage.n} ${stage.name}`;
    }
    return guid;
  };
  const named = (base, full) => {
    const fields = { ...base.fields };
    if ("target_stage_guid" in fields) {
      const guid = fields.target_stage_guid;
      delete fields.target_stage_guid;
      fields.target_stage = guid ? stageLabel(guid, base.version) : null;
    }
    for (const key of ["kept_step_guids", "go_through_step_guids"]) {
      if (!(key in fields)) continue;
      const guids = fields[key];
      delete fields[key];
      fields[key.replace("_step_guids", "_steps")] = guids.map((guid) => guidLabel(guid, base.version));
    }
    if (fields.goes_back && typeof fields.goes_back === "object") {
      const goesBack = fields.goes_back;
      fields.goes_back = { to: goesBack.to, kept_steps: goesBack.kept_step_guids.map((guid) => guidLabel(guid, base.version)) };
    }
    if (Array.isArray(fields.measures)) {
      fields.measures = fields.measures.map((judgement) => ({
        measure: judgement.measure,
        occurrences: judgement.occurrences.map((occurrence) => ({ step: occurrence.step_guid ? guidLabel(occurrence.step_guid, base.version) : null, events: occurrence.events, why: occurrence.why }))
      }));
    }
    if (base.kind === "tool_call") fields.did = whatCallDid(fields.input, projectDir, Infinity);
    if (base.kind === "workflow_version") {
      const index = versionIndex.get(fields.version);
      const doc = index === void 0 ? void 0 : log.state.versions[index];
      const before = index === void 0 || index === 0 ? void 0 : log.state.versions[index - 1];
      const edits = doc && before ? workflowEdits(before, doc).map((edit) => ({ what: edit.what, kind: edit.kind, ref: edit.ref, name: edit.name, was: edit.was })) : [];
      if (full) fields.edits = edits;
      else fields.edit_count = edits.length;
    }
    if (base.kind === "retrospective") {
      const ids = fields.work_item_ids;
      delete fields.work_item_ids;
      fields.work_items = ids.map(itemLabel);
    }
    if (STAGING_TYPES.includes(base.kind) && ignored.has(base.event_id)) fields.ignored = ignored.get(base.event_id);
    return fields;
  };
  const out = (match, full) => {
    const { base } = match;
    const fields = named(base, full);
    if (!full) for (const key of FULL_ONLY_FIELDS) delete fields[key];
    const cut = {};
    const limit = full ? FULL_TEXT_LIMIT : TEXT_LIMIT;
    const cutFields = cutTexts(fields, limit, cut, "");
    return {
      id: base.id,
      at: base.at,
      kind: base.kind,
      items: match.itemIds.map(itemLabel),
      ...match.step !== null ? { step: match.step } : {},
      ...base.version !== void 0 ? { version: base.version } : {},
      ...base.session !== void 0 ? { session: base.session } : {},
      ...cutFields,
      ...Object.keys(cut).length ? { cut } : {},
      ...match.matchedIn ? { matched_in: match.matchedIn } : {}
    };
  };
  return { itemLabel, stepOf: stepOf3, out, versionDocs, newestFirst: newestFirst2 };
}
var STAGING_TYPES = RECORD_GROUPS.staging;
function cutTexts(value, limit, cut, path5) {
  if (typeof value === "string") {
    if (value.length <= limit) return value;
    cut[path5] ??= value.length;
    return `${value.slice(0, limit)}...`;
  }
  if (Array.isArray(value)) return value.map((entry, index) => cutTexts(entry, limit, cut, `${path5}[${index}]`));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, cutTexts(entry, limit, cut, path5 ? `${path5}.${key}` : key)]));
  return value;
}
var sizeInAnswer = (value) => {
  const text = JSON.stringify(value, null, 2);
  return text.length + text.split("\n").length * 4 + 6;
};
function fitPage(head, records) {
  let used = JSON.stringify({ ...head, records: [], next: "x".repeat(200), note: "x".repeat(200) }, null, 2).length;
  const kept = [];
  for (const record2 of records) {
    const size = sizeInAnswer(record2);
    if (used + size > ANSWER_LIMIT) {
      if (kept.length === 0) kept.push(shrinkToFit(record2, ANSWER_LIMIT - used));
      return { records: kept, stoppedForSize: true };
    }
    kept.push(record2);
    used += size;
  }
  return { records: kept, stoppedForSize: false };
}
function shrinkToFit(record2, room) {
  let limit = FULL_TEXT_LIMIT;
  let shrunk = record2;
  while (sizeInAnswer(shrunk) > room && limit > 50) {
    limit = Math.floor(limit / 2);
    const cut = { ...record2.cut ?? {} };
    const { id, at, kind, items, step, version, session, cut: _cut, ...fields } = record2;
    const recut = cutTexts(fields, limit, cut, "");
    shrunk = { id, at, kind, items, ...step !== void 0 ? { step } : {}, ...version !== void 0 ? { version } : {}, ...session !== void 0 ? { session } : {}, ...recut, cut };
  }
  return shrunk;
}
function countsOf2(matched, countBy, sum, sumKinds, context, newestFirst2) {
  const rows = /* @__PURE__ */ new Map();
  let several = false;
  for (const match of matched) {
    const values = valuesOf(match, countBy, context);
    if (values.length > 1) several = true;
    for (const value of values) {
      let row = rows.get(value);
      if (!row) rows.set(value, row = { count: 0, summed: 0, tokens: 0, cost: 0, unknownCost: 0 });
      row.count++;
      if (!sumKinds.includes(match.base.kind)) continue;
      row.summed++;
      row.tokens += match.base.facets.tokens ?? 0;
      if (match.base.facets.cost === null) row.unknownCost++;
      else row.cost += match.base.facets.cost ?? 0;
    }
  }
  const byDay = countBy === "day";
  const sorted = byDay ? [...rows.entries()].sort((a, b) => a[0].localeCompare(b[0])) : [...rows.entries()].sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0]));
  const kept = byDay ? sorted.slice(-MAX_COUNT_ROWS) : sorted.slice(0, MAX_COUNT_ROWS);
  if (byDay && newestFirst2) kept.reverse();
  const summedNone = sum !== void 0 && ![...rows.values()].some((row) => row.summed > 0);
  const notes = [
    ...several ? [`A record of several ${countBy}s counts once under each, so the rows can add up to more than total.`] : [],
    ...summedNone ? [`Nothing here had ${sum} to sum. Tokens and costs are recorded from Drillmaster ${FIRST_VERSION_COUNTING_TOKENS} on, and per step from 0.27.0, and a session's transcript may not have been read.`] : []
  ];
  const shown = kept.map(([value, row]) => ({
    [countBy]: value,
    count: row.count,
    ...sum === "tokens" ? { tokens: row.summed ? row.tokens : null } : {},
    ...sum === "cost" ? { cost: row.summed ? Math.round(row.cost * 1e6) / 1e6 : null, ...row.unknownCost ? { records_of_unknown_price: row.unknownCost } : {} } : {}
  }));
  return {
    count_by: countBy,
    ...sum !== void 0 ? { sum_over: [...sumKinds] } : {},
    rows: shown,
    ...sorted.length > MAX_COUNT_ROWS ? { more_rows: sorted.length - MAX_COUNT_ROWS } : {},
    ...notes.length ? { note: notes.join(" ") } : {}
  };
}
function valuesOf(match, countBy, context) {
  const { base } = match;
  switch (countBy) {
    case "kind":
      return [base.kind];
    case "item":
      return match.itemIds.length ? match.itemIds.map(context.itemLabel) : ["no work item"];
    case "step":
      return [match.step ?? "no step"];
    case "rule":
      return base.facets.rules?.length ? base.facets.rules : ["no rule"];
    case "version":
      return [base.version ?? "no version"];
    case "session":
      return [base.session ?? "no session"];
    case "tool":
      return [base.facets.tool ?? "no tool"];
    case "day":
      return [base.at.slice(0, 10)];
    case "report_kind":
      return [base.facets.report_kind ?? "no report"];
    case "review_kind":
      return [base.facets.review_kind ?? "no review"];
    case "by":
      return [base.facets.by ?? "no by"];
  }
}
function measuresView(log, query, context, window, itemFilter, bound, cursor, eventsInBound) {
  const applying = /* @__PURE__ */ new Set(["items", "versions", "retro_items", "retro", "from", "to", "sort_by", "newest_first", "limit", "next", "view", "full"]);
  const other = Object.entries(query).filter(([key, value]) => value !== void 0 && !applying.has(key)).map(([key]) => key);
  if (other.length) refuse(`view "measures" takes items, versions, retro_items, retro, from, to, sort_by, newest_first, limit and next; not ${other.join(", ")}.`);
  checkVersions(log, query.versions);
  const events = eventsInBound();
  const extraValues = /* @__PURE__ */ new Map();
  const extraOf = (workItemId) => {
    if (!log.extraMeasures) return void 0;
    if (!extraValues.has(workItemId)) extraValues.set(workItemId, log.extraMeasures.of(events, workItemId));
    return extraValues.get(workItemId);
  };
  const rows = measureDeliveredItems(events).filter(
    (item) => window(item.delivered_at) && (!itemFilter || itemFilter.has(item.work_item_id)) && (!query.versions || query.versions.includes(item.workflow_version))
  );
  const measureNames = [...new Set(rows.flatMap((row) => Object.keys(row.values)))];
  const sortBy = query.sort_by ?? "delivered_at";
  if (sortBy !== "delivered_at" && !measureNames.includes(sortBy) && !log.extraMeasures?.names.includes(sortBy)) {
    refuse(`There is no measure "${sortBy}" on these rows. Sort by delivered_at or a measure: ${[...measureNames, ...log.extraMeasures?.names ?? []].join(", ") || "none"}.`);
  }
  const valueOf = (row) => sortBy === "delivered_at" ? row.delivered_at : row.values[sortBy] ?? extraOf(row.work_item_id)?.[sortBy] ?? null;
  const descending = sortBy !== "delivered_at" !== (query.newest_first === true);
  const compare = (a, b) => {
    if (a.value === null || b.value === null) return a.value === b.value ? a.id.localeCompare(b.id) : a.value === null ? 1 : -1;
    const byValue = a.value < b.value ? -1 : a.value > b.value ? 1 : 0;
    return (descending ? -byValue : byValue) || a.id.localeCompare(b.id);
  };
  const keyed = rows.map((row) => ({ row, key: { value: valueOf(row), id: row.work_item_id } })).sort((a, b) => compare(a.key, b.key));
  const after = cursor?.after;
  const startAt = after ? keyed.findIndex((entry) => compare(entry.key, after) > 0) : 0;
  const rest = startAt < 0 ? [] : keyed.slice(startAt);
  const limit = Math.min(query.limit ?? DEFAULT_LIMIT2, MAX_LIMIT2);
  const page = rest.slice(0, limit);
  const head = { total: rows.length, as_of: bound.at };
  const outRows = page.map(({ row }) => measureRow(row, context, extraOf(row.work_item_id)));
  const fitted = [];
  let used = JSON.stringify({ ...head, rows: [], next: "x".repeat(200) }, null, 2).length;
  for (const row of outRows) {
    const size = sizeInAnswer(row);
    if (used + size > ANSWER_LIMIT && fitted.length) break;
    fitted.push(row);
    used += size;
  }
  const last = rest[fitted.length - 1];
  return {
    ...head,
    rows: fitted,
    ...rest.length > fitted.length && last ? { next: encodeCursor({ hash: hashOf(query), bound, after: last.key }) } : {}
  };
}
function measureRow(row, context, extra) {
  const version = context.versionDocs.get(row.workflow_version) ?? context.newestFirst[0];
  const stepName2 = (guid) => guid === STEP_NOT_RECORDED || !version ? guid : stepLabel(context.newestFirst, version, guid);
  return {
    work_item: context.itemLabel(row.work_item_id),
    version: row.workflow_version,
    delivered_at: row.delivered_at,
    values: row.values,
    ...extra ?? {},
    rejections_by_step: Object.fromEntries(Object.entries(row.rejections_by_step).map(([guid, count2]) => [stepName2(guid), count2])),
    rejections_by_rule: row.rejections_by_rule,
    ...row.left_out ? { left_out: row.left_out } : {}
  };
}

// src/core/feedback.ts
var FeedbackInput = external_exports.object({ refs: external_exports.array(external_exports.string().min(1)), text: external_exports.string().min(1) }).strict();
var FEEDBACK_REFS_HELP = 'refs name what it is about: "step 1.2", "stage 1", "rule pr 1.1", "policy pr", "label bug", "capture tests", or "tool work_item_deliver" for Drillmaster itself. Leave refs empty for the workflow as a whole.';
function resolveFeedback(workflow, entries, toolNames, unknownRefs) {
  return entries.map((entry) => ({
    text: entry.text,
    refs: entry.refs.flatMap((text) => {
      try {
        const resolved = resolveRef(workflow, text, { toolNames });
        return [{ ref: resolved.ref, guid: resolved.guid }];
      } catch (error) {
        if (unknownRefs === "drop" && error instanceof InvalidReference) return [];
        throw error;
      }
    })
  }));
}
var asFeedbackList = (value) => {
  if (Array.isArray(value)) return value;
  return typeof value === "string" && value.trim() ? [{ refs: [], text: value }] : [];
};
var inputRefs = (entries) => entries.map((entry) => ({ ...entry, refs: entry.refs.map((mention) => mention.ref.startsWith("metric ") ? { ...mention, ref: `input ${mention.ref.slice("metric ".length)}` } : mention) }));
function migrateEvent(raw) {
  const event = raw.type === "metric_recorded" ? { ...raw, type: "input_set" } : raw;
  if (event.type === "post_mortem_written" && Array.isArray(event.keep)) return { ...event, keep: inputRefs(event.keep), change: inputRefs(event.change) };
  if (event.type === "post_mortem_written") {
    const legacy = event;
    const { free_text: freeText, experiment_reflections: _reflections, ...rest } = legacy;
    return {
      ...rest,
      keep: asFeedbackList(legacy.keep),
      change: [...asFeedbackList(legacy.change), ...asFeedbackList(freeText)]
    };
  }
  return event;
}
function feedbackOfEvents(events) {
  const latestNoted = /* @__PURE__ */ new Map();
  for (const event of events) if (event.type === "retrospective_noted") latestNoted.set(event.retro_id, event.id);
  return events.map((event) => {
    const entries = event.type === "post_mortem_written" && event.author === "agent" ? [...event.keep, ...event.change].map((entry) => ({ entry, from: "agent's post mortem", workItemId: event.work_item_id })) : event.type === "retrospective_noted" && latestNoted.get(event.retro_id) === event.id ? event.proposals.map((entry) => ({ entry, from: `retrospective ${event.retro_id}, proposed`, workItemId: null })) : [];
    return { event, entries };
  });
}
function feedbackOnDrillmaster(events) {
  return feedbackOfEvents(events).flatMap(({ event, entries }) => {
    return entries.flatMap(
      ({ entry, from, workItemId }) => entry.refs.filter((mention) => mention.ref.startsWith("tool ")).map((mention) => ({ at: event.at, tool: currentToolName(mention.ref.slice("tool ".length)), text: entry.text, from, work_item_id: workItemId }))
    );
  });
}

// src/core/toolCapture.ts
var SHELL_TOOLS = /^(Bash|PowerShell)$/;
var MAX_KEPT_ENTRIES = 50;
var MAX_KEPT_LINE_LENGTH = 300;
var OUTPUT_LENGTH_CLAUDE_CODE_MAY_SHORTEN = 25e3;
var capLine = (line) => line.length > MAX_KEPT_LINE_LENGTH ? `${line.slice(0, MAX_KEPT_LINE_LENGTH)}...` : line;
function captureToolOutput(workflow, toolName, toolInput, output, redact) {
  if (!workflow || !toolName || !SHELL_TOOLS.test(toolName) || output === void 0) return void 0;
  const command = toolInput && typeof toolInput === "object" ? toolInput.command : void 0;
  if (typeof command !== "string") return void 0;
  const rules = workflow.tool_captures.filter((rule) => new RegExp(rule.command).test(command));
  if (rules.length === 0) return void 0;
  const result = { captures: [], foundNothing: [], mayBeShortened: output.length >= OUTPUT_LENGTH_CLAUDE_CODE_MAY_SHORTEN };
  for (const rule of rules) {
    const entries = runPipeline(parsePipeline(rule.keep), output).slice(0, MAX_KEPT_ENTRIES);
    if (entries.length === 0) {
      result.foundNothing.push(rule.name);
      continue;
    }
    result.captures.push({
      name: rule.name,
      lines: entries.map((entry) => redact(capLine(entry.line))),
      fields: entries.filter((entry) => Object.keys(entry.fields).length > 0).map((entry) => Object.fromEntries(Object.entries(entry.fields).map(([field, value]) => [field, redact(capLine(value))])))
    });
  }
  return result;
}

// src/core/hooks.ts
var HOOK_EVENTS = ["SessionStart", "UserPromptSubmit", "PreToolUse", "PostToolUse", "PostToolUseFailure", "Stop", "SubagentStop", "SessionEnd"];
var TRANSCRIPT_READ_HOOKS = /* @__PURE__ */ new Set(["Stop", "SubagentStop", "SessionEnd"]);
var MAX_TRANSCRIPT_PATH_LENGTH = 1e3;
var MAX_TRACED_INPUT_LENGTH = 2e3;
var MAX_TRACED_OUTPUT_LINES = 20;
var MAX_TRACED_OUTPUT_LENGTH = 2e3;
var SECRET_KEY_NAME = /token/i;
var SECRET_IN_JSON_TEXT = /(\\?"(?:agent_)?token\\?"\s*:\s*\\?")[^"\\]+/g;
var WELL_KNOWN_SECRETS = [
  [/(agent_token:\s*)[A-Za-z0-9_-]+/g, "$1[redacted]"],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g, "[redacted private key]"],
  [/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}/g, "[redacted]"],
  [/\bgithub_pat_[A-Za-z0-9_]{20,}/g, "[redacted]"],
  [/\bsk-[A-Za-z0-9_-]{16,}/g, "[redacted]"],
  [/\bAKIA[0-9A-Z]{16}\b/g, "[redacted]"],
  [/\bxox[abposr]-[A-Za-z0-9-]{10,}/g, "[redacted]"],
  [/\b(\w*(?:password|passwd|pwd|secret|api[_-]?key))(\s*[=:]\s*)("?)[^\s"',;]+/gi, "$1$2$3[redacted]"]
];
var redactSecretText = (text) => WELL_KNOWN_SECRETS.reduce((redacted, [pattern, replacement]) => redacted.replace(pattern, replacement), text.replace(SECRET_IN_JSON_TEXT, "$1[redacted]"));
function redactTokens(value) {
  if (typeof value === "string") return redactSecretText(value);
  if (Array.isArray(value)) return value.map(redactTokens);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, field]) => [key, SECRET_KEY_NAME.test(key) && typeof field === "string" ? "[redacted]" : redactTokens(field)])
    );
  }
  return value;
}
function truncateForTrace(value) {
  if (value === void 0) return void 0;
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return text.length > MAX_TRACED_INPUT_LENGTH ? `${text.slice(0, MAX_TRACED_INPUT_LENGTH)}...` : text;
}
var CLAUDE_CODE_CWD_NOTE = /\s*Shell cwd was reset to [^\n]*\s*$/;
var toolOutputText = (toolResponse) => toolResponseText(toolResponse)?.replace(CLAUDE_CODE_CWD_NOTE, "");
function toolResponseText(toolResponse) {
  if (toolResponse === void 0 || toolResponse === null) return void 0;
  if (typeof toolResponse === "string") return toolResponse;
  if (Array.isArray(toolResponse)) {
    const texts = toolResponse.map((part) => part && typeof part === "object" && typeof part.text === "string" ? part.text : JSON.stringify(part));
    return texts.join("\n");
  }
  if (typeof toolResponse === "object") {
    const { stdout, stderr, content, error } = toolResponse;
    const streams = [stdout, stderr].filter((stream) => typeof stream === "string" && stream !== "");
    if (streams.length) return streams.join("\n");
    if (typeof error === "string") return error;
    if (typeof content === "string") return content;
    if (Array.isArray(content)) return toolResponseText(content);
  }
  return JSON.stringify(toolResponse);
}
function outputTailForTrace(toolResponse) {
  const text = toolResponseText(toolResponse);
  if (!text?.trim()) return void 0;
  const tail = text.trimEnd().split(/\r?\n/).slice(-MAX_TRACED_OUTPUT_LINES).join("\n");
  const capped3 = tail.length > MAX_TRACED_OUTPUT_LENGTH ? `...${tail.slice(-MAX_TRACED_OUTPUT_LENGTH)}` : tail;
  return redactSecretText(capped3);
}
function exitCodeOf(toolResponse) {
  if (!toolResponse || typeof toolResponse !== "object") return void 0;
  const { exit_code, exitCode, returnCode, code } = toolResponse;
  const found = [exit_code, exitCode, returnCode, code].find((candidate) => typeof candidate === "number");
  return found;
}
var TAKE_UP_TOOL2 = tracedToolPattern(TAKE_UP_TOOLS);
var NAMED_WORK_ITEM = new RegExp(`${WORK_ITEM_ID_PATTERN.source}\\s*\\\\?"?([A-Za-z0-9_-]+)`);
function takenUpWorkItemId(payload) {
  if (payload.hook_event_name !== "PostToolUse" || !payload.tool_name || !TAKE_UP_TOOL2.test(payload.tool_name) || toolResponseIsError(payload.tool_response)) return void 0;
  return NAMED_WORK_ITEM.exec(JSON.stringify(payload.tool_response ?? ""))?.[1];
}
function toolResponseIsError(toolResponse) {
  if (!toolResponse || typeof toolResponse !== "object") return false;
  const { isError, is_error, error, success } = toolResponse;
  return isError === true || is_error === true || error !== void 0 && error !== null || success === false;
}
function handleHook(state, hookEvent, payload, recordRaw, context = {}) {
  if (!state.initialized || !state.workflow) return { events: [] };
  const sessionId = payload.session_id;
  if (!sessionId) return { events: [] };
  const events = [];
  const knownSession = state.sessions[sessionId];
  if (!knownSession) {
    events.push({ type: "session_registered", session_id: sessionId, source: hookEvent === "SessionStart" ? payload.source ?? "startup" : "implicit" });
  }
  const transcriptPath = payload.transcript_path;
  if (typeof transcriptPath === "string" && transcriptPath && transcriptPath.length <= MAX_TRANSCRIPT_PATH_LENGTH && knownSession?.transcript_path !== transcriptPath) {
    events.push({ type: "session_transcript", session_id: sessionId, path: transcriptPath });
  }
  let workItemId = knownSession?.work_item_id ?? null;
  const takenUpId = takenUpWorkItemId({ ...payload, hook_event_name: hookEvent });
  if (takenUpId && state.workItems[takenUpId]) {
    const held = heldItemOf(state, sessionId);
    if (held && held.work_item_id !== takenUpId) {
      const name = heldNameOf(state.workItems[takenUpId]);
      events.push({ type: "work_item_stopped", work_item_id: held.work_item_id, why: `This session took up ${name} without stopping it`, stage: held.stage, step: held.step, implicit: "switched", session_id: sessionId });
    }
    events.push({ type: "session_bound", session_id: sessionId, work_item_id: takenUpId });
    workItemId = takenUpId;
  }
  const item = workItemId ? state.workItems[workItemId] : void 0;
  const trace = {
    type: "work_trace",
    session_id: sessionId,
    work_item_id: workItemId,
    ...item ? atStep(workflowOfWorkItem(state, item), item.stage, item.step) : { stage: null, step: null },
    hook: hookEvent
  };
  if (payload.tool_name) {
    trace.tool = payload.tool_name;
    trace.input = truncateForTrace(redactTokens(payload.tool_input));
  }
  if (hookEvent === "PostToolUse" || hookEvent === "PostToolUseFailure") {
    const failed = hookEvent === "PostToolUseFailure";
    const response = failed ? payload.error ?? payload.tool_response : payload.tool_response;
    const exitCode = exitCodeOf(response);
    trace.error = failed || toolResponseIsError(response) || exitCode !== void 0 && exitCode !== 0;
    if (exitCode !== void 0) trace.exit_code = exitCode;
    const workflow = item ? workflowOfWorkItem(state, item) : state.workflow;
    const captured = captureToolOutput(workflow, payload.tool_name, payload.tool_input, toolOutputText(response), (text) => redactTokens(text));
    if (captured?.captures.length) trace.captures = captured.captures;
    if (captured?.foundNothing.length) trace.capture_found_nothing = captured.foundNothing;
    if (captured?.mayBeShortened) trace.output_may_be_shortened = true;
    if (!captured?.captures.length) {
      const output = outputTailForTrace(redactTokens(response));
      if (output) trace.output = output;
    }
  }
  if (hookEvent === "UserPromptSubmit" && typeof payload.prompt === "string") trace.prompt = redactSecretText(payload.prompt);
  if (hookEvent === "Stop" && typeof payload.last_assistant_message === "string" && payload.last_assistant_message.trim()) {
    trace.agent_message = capped(redactSecretText(payload.last_assistant_message.trim()), MAX_AGENT_MESSAGE_LENGTH);
  }
  if (hookEvent === "PreToolUse" && payload.tool_name === ASK_USER_QUESTION2) {
    const filledIn = ownerAnswersOf({ answers: (payload.tool_input ?? {}).answers });
    if (filledIn.length) trace.agent_answers = filledIn;
  }
  if (hookEvent === "PostToolUse" && payload.tool_name === ASK_USER_QUESTION2) {
    const asked = questionsAskedOf(payload.tool_input);
    if (asked.length) trace.asked = asked;
    const answers = ownerAnswersOf(payload.tool_response);
    const filledInByAgent = typeof payload.tool_use_id === "string" && state.agentFilledIn[payload.tool_use_id];
    if (answers.length) trace[filledInByAgent ? "agent_answers" : "answers"] = answers;
  }
  if (recordRaw) trace.raw = redactTokens(payload);
  if (typeof payload.tool_use_id === "string") trace.tool_use_id = payload.tool_use_id;
  events.push(trace);
  if (hookEvent === "SessionStart") return { events, output: briefSession(state, item, context, sessionId) };
  if (hookEvent === "UserPromptSubmit") return { events, output: questionsWaiting(state, workItemId) };
  return { events };
}
var OWNER_DECIDES = "Owner decides Owner gates, skips and hand-ins of the staged change (a hand-in by the workflow version it makes, or its number) in Owner's own words, in chat or in answers to your own questions: Drillmaster reads what Owner said, and records what Owner accepted or rejected, when work_item_status is called (for a hand-in, workflow_stage show or apply; for your question to stage a change, any workflow_stage call).";
function questionsWaiting(state, workItemId) {
  const waiting = pendingOwnerQuestions(state).filter((question) => "work_item_id" in question ? question.work_item_id === workItemId : true);
  if (waiting.length === 0) return void 0;
  const ofStaging = (question) => question.kind === "staged_change" || question.kind === "staged_edit";
  const plan = waiting.some(ofStaging);
  const work = waiting.some((question) => !ofStaging(question));
  const call = work ? `work_item_status${plan ? " (for the staged change, workflow_stage show)" : ""}` : "workflow_stage show";
  const asks = waiting.map((question) => question.header.toLowerCase()).join(", ");
  return {
    hookSpecificOutput: {
      hookEventName: "UserPromptSubmit",
      additionalContext: `Drillmaster: ${waiting.length} decision${waiting.length > 1 ? "s wait" : " waits"} for Owner (${asks}). Drillmaster reads Owner's words, and records what Owner accepted or rejected, when ${call} is called.`
    }
  };
}
var ASK_USER_QUESTION2 = "AskUserQuestion";
var MAX_ANSWER_LENGTH = 2e3;
var MAX_AGENT_MESSAGE_LENGTH = 4e3;
var capped = (text, maxLength) => text.length > maxLength ? `${text.slice(0, maxLength)}...` : text;
function questionsAskedOf(input) {
  const { questions } = input ?? {};
  return (Array.isArray(questions) ? questions : []).flatMap((question) => {
    if (typeof question?.question !== "string") return [];
    const options = (Array.isArray(question.options) ? question.options : []).flatMap(
      (option) => typeof option?.label === "string" ? [capped(redactSecretText(`${option.label}${typeof option.description === "string" && option.description ? `: ${option.description}` : ""}`), MAX_ANSWER_LENGTH)] : []
    );
    return [{ question: capped(redactSecretText(question.question), MAX_ANSWER_LENGTH), options }];
  });
}
function ownerAnswersOf(response) {
  const { answers = {}, annotations = {} } = response ?? {};
  return [.../* @__PURE__ */ new Set([...Object.keys(answers), ...Object.keys(annotations)])].flatMap((question) => {
    const answer = typeof answers[question] === "string" ? redactTokens(answers[question]).slice(0, MAX_ANSWER_LENGTH) : "";
    const notes = annotations[question]?.notes;
    const note = typeof notes === "string" && notes.trim() ? redactTokens(notes.trim()).slice(0, MAX_ANSWER_LENGTH) : void 0;
    return answer || note ? [{ question, answer, ...note ? { notes: note } : {} }] : [];
  });
}
function stagingLine(state) {
  const staged = state.staged;
  if (!staged) return void 0;
  const count2 = `${staged.changes.length} change${staged.changes.length === 1 ? "" : "s"}`;
  const handIn = staged.hand_in;
  const named = handIn ? handInName(state) : "";
  const stands = !handIn ? "not handed in yet: when Owner is happy with it, /drillmaster:commit-workflow-changes hands it in and asks Owner" : handIn.decided === "approved" ? `Owner approved ${named}: apply it (/drillmaster:commit-workflow-changes does)` : handIn.decided === "declined" ? `Owner sent ${named} back: stage what Owner asks (/drillmaster:stage-workflow-change)` : `${named} waits for Owner (/drillmaster:commit-workflow-changes asks)`;
  const moved = staged.base_version !== state.workflow?.version ? ` The workflow changed under it (${staged.base_version} to ${state.workflow?.version}): rebase it.` : "";
  return `A staged change of ${count2} to workflow ${staged.base_version} is open, ${stands}. workflow_stage show shows it; Owner sees the workflow after it on the viewer's process page.${moved}`;
}
function holdingLine(state, item, sessionId) {
  const takeUp = "Start or resume one (work_item_start, work_item_resume).";
  if (item && item.status === "active" && item.held_by === sessionId) {
    return `This session holds it: ${ONE_ITEM_PER_SESSION.toLowerCase().replace(/\.$/, "")}. Deliver it, ask Owner whether to abandon it, or stop work on it (work_item_stop, with why) before taking up another.`;
  }
  const left = state.sessions[sessionId]?.left;
  const leftItem = left ? state.workItems[left.work_item_id] : void 0;
  if (left && leftItem && !item) {
    const name = heldNameOf(leftItem);
    if (left.how === "stopped") return `You stopped work on ${name} (${leftItem.stopped?.why ?? "no reason kept"}); it stays open. ${takeUp}`;
    return `${name} was taken up in another session; this session holds no work item. ${takeUp}`;
  }
  return item ? void 0 : ONE_ITEM_PER_SESSION;
}
function briefSession(state, item, context, sessionId) {
  const workflow = state.workflow;
  const holding = holdingLine(state, item, sessionId);
  const lines = [
    `Drillmaster runs this project (workflow version ${workflow.version}). Owner's objective: "${workflow.objective.text}".`,
    "Every action you take is recorded in the work traces. Load the /drillmaster:concept skill if any Drillmaster term is unclear.",
    item?.status === "abandoned" ? `Your last work item, ${item.work_item_id} (${item.issue}), was abandoned, as Owner said: it is closed. Start new work with work_item_start, or take up one from an earlier session with work_item_resume.` : item?.status === "delivered" ? `Your last work item, ${item.work_item_id} (${item.issue}), is delivered. What Owner asks for on it still counts on it; start new work with work_item_start, or take up one from an earlier session with work_item_resume.` : item ? `You are on work item ${item.work_item_id} (${item.issue}), at ${item.stage === null ? "no work stage yet" : `work step ${item.stage}.${item.step}`}.` : "Start every work item with the work_item_start tool, with its ticket's key (create the ticket first, or ask Owner for its key), or take up one from an earlier session with work_item_resume, and report to Drillmaster as you go. The /drillmaster:work skill shows how.",
    ...holding ? [holding] : []
  ];
  if (item?.pending_gate) {
    lines.push(`The ${item.pending_gate.gate} gate of work step ${item.pending_gate.stage}.${item.pending_gate.step} is pending.`);
  }
  const ownerQuestions = pendingOwnerQuestions(state);
  if (ownerQuestions.length) {
    const ofStaging = ownerQuestions.filter((question) => question.kind === "staged_change" || question.kind === "staged_edit").length;
    const shows = ofStaging === ownerQuestions.length ? "workflow_stage show shows what Owner decides on" : `work_item_status shows what Owner decides on${ofStaging ? " (for a hand-in, or your question to stage a change, workflow_stage show)" : ""}`;
    lines.push(`${ownerQuestions.length} decision${ownerQuestions.length > 1 ? "s wait" : " waits"} for Owner (${ownerQuestions.map((question) => question.header.toLowerCase()).join(", ")}); ${shows}.`);
  }
  lines.push(OWNER_DECIDES);
  const staging = stagingLine(state);
  if (staging) lines.push(staging);
  if (context.repositoryProblem) {
    lines.push(`The Drillmaster repository could not be updated (${context.repositoryProblem}). Drillmaster keeps every event and tries again at the next stage end; tell Owner.`);
  }
  for (const note of context.storeNotes ?? []) lines.push(`${note} Tell Owner.`);
  if (context.retrospectiveDue) {
    lines.push(`A workflow retrospective is due: ${context.retrospectiveDue}. Suggest it to Owner (/drillmaster:retrospective); Owner decides when.`);
  }
  if (workflow.stages.length === 0) {
    lines.push("The workflow has no work stages yet: do your best, and Owner will step in where needed. The workflow grows from that.");
  }
  if (context.pinNotice) lines.push(`${context.pinNotice} Tell Owner.`);
  return { ...context.pinNotice ? { systemMessage: context.pinNotice } : {}, hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: lines.join("\n") } };
}

// src/adapters/transcriptFiles.ts
import { lstat, open, readdir } from "node:fs/promises";
import path from "node:path";
var nodeTranscriptFiles = {
  async stat(file) {
    try {
      const stats = await lstat(file);
      return stats.isFile() ? { size: stats.size, mtimeMs: stats.mtimeMs } : void 0;
    } catch {
      return void 0;
    }
  },
  async read(file, from, length) {
    const handle = await open(file, "r");
    try {
      const buffer = new Uint8Array(length);
      const { bytesRead } = await handle.read(buffer, 0, length, from);
      return buffer.subarray(0, bytesRead);
    } finally {
      await handle.close();
    }
  },
  async list(dir) {
    try {
      return await readdir(dir);
    } catch {
      return [];
    }
  }
};
var SESSION_ID = /^[A-Za-z0-9_-]{1,100}$/;
var AGENT_FILE = /^agent-([A-Za-z0-9_-]{1,100})\.jsonl$/;
function sessionTranscriptOf(sessionId, file) {
  if (!file || !SESSION_ID.test(sessionId) || !path.isAbsolute(file)) return void 0;
  return path.basename(file) === `${sessionId}.jsonl` && path.normalize(file) === file ? file : void 0;
}
async function subagentTranscriptsOf(files, sessionFile, sessionId) {
  const dir = path.join(path.dirname(sessionFile), sessionId, "subagents");
  return (await files.list(dir)).flatMap((name) => {
    const agent = AGENT_FILE.exec(name);
    return agent ? [{ transcript: `agent-${agent[1]}`, file: path.join(dir, name) }] : [];
  });
}

// src/core/transcripts.ts
var ASSISTANT_LINE = '"type":"assistant"';
var SYNTHETIC_MODEL = "<synthetic>";
var count = (value) => typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
function tokensOfUsage(usage) {
  const written = count(usage.cache_creation_input_tokens);
  const split = usage.cache_creation;
  const oneHour = split ? count(split.ephemeral_1h_input_tokens) : 0;
  const fiveMinutes = split ? count(split.ephemeral_5m_input_tokens) : written;
  return {
    input: count(usage.input_tokens),
    output: count(usage.output_tokens),
    cache_write_5m: fiveMinutes,
    cache_write_1h: oneHour,
    cache_read: count(usage.cache_read_input_tokens),
    web_search_requests: count(usage.server_tool_use?.web_search_requests)
  };
}
var hasTokens = (counts) => Object.values(counts).some((value) => value > 0);
var increase = (later, earlier) => {
  const added = zeroTokens();
  for (const kind of Object.keys(added)) added[kind] = Math.max(0, later[kind] - earlier[kind]);
  return added;
};
function readTranscriptChunk(chunk, mark, options) {
  const lastNewline = chunk.lastIndexOf(10);
  if (lastNewline < 0) return { replies: [], mark, consumed: 0 };
  const text = new TextDecoder().decode(chunk.subarray(0, lastNewline + 1));
  const replies = [];
  let lastId = mark.last_message_id;
  let lastUsage = mark.last_usage;
  for (const line of text.split("\n")) {
    if (!line.includes(ASSISTANT_LINE)) continue;
    let parsed;
    try {
      parsed = JSON.parse(line);
    } catch {
      continue;
    }
    if (parsed.type !== "assistant" || !parsed.message || typeof parsed.message.id !== "string" || !parsed.message.usage) continue;
    const model = typeof parsed.message.model === "string" ? parsed.message.model : "";
    if (!model || model === SYNTHETIC_MODEL) continue;
    if (options.ownTranscript && parsed.isSidechain === true) continue;
    const at = typeof parsed.timestamp === "string" ? parsed.timestamp : "";
    if (options.notBefore && at && at < options.notBefore) continue;
    const usage = tokensOfUsage(parsed.message.usage);
    const id = parsed.message.id;
    const counted = id === lastId && lastUsage ? increase(usage, lastUsage) : usage;
    if (id === lastId && lastUsage) lastUsage = maxOf(lastUsage, usage);
    else {
      lastId = id;
      lastUsage = usage;
    }
    if (!hasTokens(counted)) continue;
    const prompt = usage.input + usage.cache_read + usage.cache_write_5m + usage.cache_write_1h;
    replies.push({
      message_id: id,
      at,
      model,
      speed: parsed.message.usage.speed === "fast" ? "fast" : "standard",
      ...isLongPrompt(model, prompt) ? { tier: "long" } : {},
      usage: counted
    });
  }
  return {
    replies: mergeRepliesById(replies),
    mark: { offset: mark.offset + lastNewline + 1, ...lastId ? { last_message_id: lastId } : {}, ...lastUsage ? { last_usage: lastUsage } : {} },
    consumed: lastNewline + 1
  };
}
var maxOf = (a, b) => {
  const most = zeroTokens();
  for (const kind of Object.keys(most)) most[kind] = Math.max(a[kind], b[kind]);
  return most;
};
function mergeRepliesById(replies) {
  const merged = [];
  for (const reply of replies) {
    const previous = merged.at(-1);
    if (previous && previous.message_id === reply.message_id) {
      for (const kind of Object.keys(previous.usage)) previous.usage[kind] += reply.usage[kind];
      continue;
    }
    merged.push({ ...reply, usage: { ...reply.usage } });
  }
  return merged;
}

// src/transcriptReading.ts
var TRANSCRIPT_CHUNK_BYTES = 8 * 1024 * 1024;
var MARK_ONLY_AFTER_BYTES = 1024 * 1024;
var SWEEP_DAYS = 7;
var MAX_RETRIES = 5;
async function readSessionTranscripts(host, sessionId) {
  const session = (await host.state()).sessions[sessionId];
  const sessionFile = sessionTranscriptOf(sessionId, session?.transcript_path);
  if (!sessionFile) return;
  const transcripts = [{ transcript: "session", file: sessionFile }, ...await subagentTranscriptsOf(host.files, sessionFile, sessionId)];
  for (const { transcript, file } of transcripts) await readTranscript(host, sessionId, transcript, file);
}
async function readTranscript(host, sessionId, transcript, file) {
  const key = transcriptKey(sessionId, transcript);
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    const state = await host.state();
    const committed = markOf(state.transcriptMarks[key]);
    const outcome = await readFrom(host.files, file, committed, { ownTranscript: transcript === "session", notBefore: state.sessions[sessionId]?.registered_at ?? void 0 });
    if (outcome === "unchanged") return;
    let raced = false;
    await host.commit((fresh) => {
      if ((fresh.transcriptMarks[key]?.offset ?? 0) !== committed.offset) {
        raced = true;
        return [];
      }
      const parts = outcome.replies.length ? partsOfReplies(fresh, sessionId, outcome.replies) : [];
      if (!parts.length && outcome.mark.offset - committed.offset <= MARK_ONLY_AFTER_BYTES && !outcome.shrunk) return [];
      return [tokensUsedEvent(sessionId, transcript, committed.offset, outcome.mark, parts)];
    });
    if (!raced) return;
  }
}
var markOf = (stored) => stored ? { offset: stored.offset, ...stored.last_message_id ? { last_message_id: stored.last_message_id, last_usage: stored.last_usage } : {} } : { offset: 0 };
async function readFrom(files, file, mark, options) {
  const stat = await files.stat(file);
  if (!stat || stat.size === mark.offset) return "unchanged";
  if (stat.size < mark.offset) return { replies: [], mark: { offset: stat.size }, shrunk: true };
  const replies = [];
  let current = mark;
  while (current.offset < stat.size) {
    const chunk = await files.read(file, current.offset, Math.min(TRANSCRIPT_CHUNK_BYTES, stat.size - current.offset));
    const read = readTranscriptChunk(chunk, current, options);
    if (read.consumed === 0) break;
    replies.push(...read.replies);
    current = read.mark;
  }
  return current.offset === mark.offset ? "unchanged" : { replies, mark: current, shrunk: false };
}
function tokensUsedEvent(sessionId, transcript, from, mark, parts) {
  const items = new Set(parts.map((part) => part.work_item_id));
  return {
    type: "tokens_used",
    session_id: sessionId,
    transcript,
    read: { from, ...mark },
    parts,
    ...items.size === 1 ? { work_item_id: [...items][0] } : {}
  };
}
async function sessionsToSweep(files, state, events, nowMs) {
  const ended = new Set(events.flatMap((event) => event.type === "work_trace" && event.hook === "SessionEnd" ? [event.session_id] : []));
  const sweep = [];
  for (const session of Object.values(state.sessions)) {
    const file = sessionTranscriptOf(session.session_id, session.transcript_path);
    if (!file) continue;
    const stat = await files.stat(file);
    if (!stat || nowMs - stat.mtimeMs > SWEEP_DAYS * 24 * 60 * 60 * 1e3) continue;
    if (ended.has(session.session_id) && state.transcriptMarks[transcriptKey(session.session_id, "session")]?.offset === stat.size) continue;
    sweep.push(session.session_id);
  }
  return sweep;
}

// src/core/stagingWords.ts
var BARE_WORDS = new Set(
  "yes yeah yep yup ya ok okay k sure fine good great nice perfect cool alright right correct agreed agree absolutely definitely certainly indeed please pls thanks thank you go ahead on do it that this those these them both all too also and the a an of to one ones other others same sounds looks seems like lets let's let us me we i please then now so well sir it's that's is are be will would should could can just really very much lot lots love idea ideas suggestion suggestions proposal proposals plan change changes changed make made add added stage staged update apply do does done workflow drillmaster with in for my your our you it's yes".split(/\s+/)
);
function namesSomething(quote2) {
  const words2 = quote2.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? [];
  return words2.some((word) => !BARE_WORDS.has(word));
}
function placeOfQuote(line, quote2, verbatim) {
  if (!line.used) return { at: verbatim ? Math.max(0, line.words.indexOf(quote2)) : -1 };
  const used = line.used;
  const staged = used.length ? used.map((earlier) => `"${earlier.change}"`).join(", ") : "another change";
  if (!verbatim) return { why: `Owner's line was already used to stage ${staged}, and the words given for this edit are not in it word for word.` };
  if (!namesSomething(quote2)) return { why: `Owner's "${quote2}" was already used to stage ${staged}; a yes stages one change, so Owner must name this one.` };
  const taken = (at) => used.some((earlier) => earlier.at < 0 || at < earlier.at + earlier.quote.length && earlier.at < at + quote2.length);
  for (let at = line.words.indexOf(quote2); at >= 0; at = line.words.indexOf(quote2, at + 1)) if (!taken(at)) return { at };
  return { why: `Owner's words "${quote2}" already staged ${staged}; they count for no other change.` };
}

// src/core/render.ts
var quoteBlock = (text) => text.split("\n").map((line) => `> ${line}`).join("\n");
function renderStep(workflow, stageNumber, stepNumber) {
  const stage = workflow.stages.find((candidate) => candidate.n === stageNumber);
  const step = stage?.steps.find((candidate) => candidate.n === stepNumber);
  if (!stage || !step) return `Work step ${stageNumber}.${stepNumber} does not exist in workflow ${workflow.version}.`;
  const rules = step.rules.map((ruleRef) => {
    const rule = findRule(workflow, ruleRef);
    return `- \`${ruleRef}\`: ${rule.rule}. Verified by: ${rule.verified_by}.`;
  });
  const gateArgs = {
    token: "<your agent_token>",
    step: stepName(stageNumber, stepNumber),
    ...step.gate === "owner" ? {} : { self_check_report: step.rules.map((ruleRef) => ({ rule: ruleRef, accepted: true, evidence: "<what shows it, e.g. a command and its output>" })) },
    text: step.gate === "owner" ? `<what Owner should look at${step.report.length ? `: ${step.report.join("; ")}` : ""}>` : step.report.length ? `<${step.report.join("; ")}>` : "<what you did>"
  };
  const gateWho = {
    self: "you judge it yourself",
    drillmaster: "Drillmaster judges it from your report and the work traces",
    owner: "Owner judges it, in Owner's own words, on your report and the assumptions you reported; no self check"
  }[step.gate];
  const skipWho = { self: "you decide", drillmaster: "Drillmaster decides", owner: "Owner decides" };
  return [
    `## Work step ${stageNumber}.${stepNumber}: ${step.name}`,
    "",
    `Stage ${stage.n} "${stage.name}"${stage.purpose ? `: ${stage.purpose}` : ""}`,
    "",
    ...stage.if || step.if ? [`Applies only when ${[stage.if, step.if].filter(Boolean).map((condition) => / or /.test(condition) ? `(${condition})` : condition).join(" and ")}.`, ""] : [],
    "**Do this:**",
    quoteBlock(step.instruction || "No instruction yet. Do what the step name says, and report what was missing."),
    "",
    `**Gate:** ${step.gate} (${gateWho}).`,
    "",
    "**Rules the gate checks:**",
    ...rules.length ? rules : ["- none"],
    "",
    `**Report with the gate:** ${step.report.length ? step.report.join("; ") : "what you did"}.`,
    ...step.skippable ? ["", `**Skippable** (${skipWho[step.skippable]}): if this work item doesn't need the step, call \`work_item_skip\` with \`{"token": "<your agent_token>", "step": "${stepName(stageNumber, stepNumber)}", "why": "<why this work item doesn't need it>"}\`.`] : [],
    "",
    step.gate === "owner" ? "When the work is done, hand in the gate with `work_item_gate` (add `labels` to report labels, `artifacts` for files that show the result):" : "When the work is done, hand in the gate with `work_item_gate`, one self check per rule (add `labels` to report labels, `artifacts` for files that show the result):",
    "```json",
    JSON.stringify(gateArgs, null, 2),
    "```"
  ].join("\n");
}
var goOnLater = (resumeBy) => resumeBy ? `A later session takes it up with \`work_item_resume\`, ${resumeBy.key ? `by key ${resumeBy.key}, or ` : ""}by the work item id ${resumeBy.work_item_id}.` : "A later session takes it up with `work_item_resume`, by its key or its work item id.";
function renderMove(workflow, move, resumeBy) {
  const skipped = (move.skipped_by_condition ?? []).map((skip) => `- Skipped step ${skip.step}: ${skip.why}`);
  const next = renderNextInSession(workflow, move, resumeBy);
  return skipped.length ? ["**Skipped, as the workflow says for this work item:**", ...skipped, "", next].join("\n") : next;
}
function renderNextInSession(workflow, { next, done, session_done: sessionDone, waiting_for_labels: waitingFor }, resumeBy) {
  if (sessionDone && !done && next.stage !== null) {
    const stage = workflow.stages.find((candidate) => candidate.n === next.stage);
    return [
      "**This session's stages are done.**",
      `The work item is at step ${next.stage}.${next.step}, in stage ${next.stage} "${stage?.name ?? ""}", which this session doesn't work on. Stop here, and tell Owner where the work item is and what comes next.`,
      goOnLater(resumeBy)
    ].join("\n");
  }
  if (waitingFor?.length && next.stage !== null) {
    return [
      `**Step ${next.stage}.${next.step} waits for labels that are not reported**: work can't go on until they are.`,
      renderWaitList(waitingFor),
      "",
      renderNext(workflow, next, done)
    ].join("\n");
  }
  return renderNext(workflow, next, done);
}
function renderNext(workflow, next, done) {
  if (done || next.stage === null || next.step === null) return DELIVER_LINE;
  return renderStep(workflow, next.stage, next.step);
}
function renderSessionOutline(workflow, inSession2, at) {
  const gateWords = { self: "self gate", drillmaster: "Drillmaster gate", owner: "Owner gate" };
  const stages = workflow.stages.filter(inSession2);
  return [
    "**This session's work stages** (each step's instruction comes when you reach it):",
    ...stages.flatMap((stage) => [
      `- Stage ${stage.n} "${stage.name}"${stage.if ? `, only when ${stage.if}` : ""}`,
      ...stage.steps.map((step) => {
        const details = [gateWords[step.gate], ...step.if ? [`only when ${step.if}`] : [], ...step.skippable ? [`skippable (${step.skippable === "self" ? "you decide" : `${step.skippable === "owner" ? "Owner" : "Drillmaster"} decides`})`] : []];
        const here = at.stage === stage.n && at.step === step.n ? " <- you are here" : "";
        return `  - ${stage.n}.${step.n} ${step.name} (${details.join(", ")})${here}`;
      })
    ])
  ].join("\n");
}
function renderStarted(args) {
  return [
    `# Work item ${args.workItemId} started: ${args.name}`,
    "",
    `work_item_id: ${args.workItemId}`,
    `agent_token: ${args.agentToken}`,
    "",
    "Keep the token to yourself, and pass it to every work tool. Report as you go with `work_item_report`.",
    `Workflow version ${args.workflow.version}.${args.sessionStages ? ` This session works on ${args.sessionStages}, and stops when the last of them is done.` : ""}`,
    "",
    renderSessionOutline(args.workflow, args.inSession, args.move.next),
    "",
    renderMove(args.workflow, args.move, { key: args.key, work_item_id: args.workItemId })
  ].join("\n");
}
var renderWaitList = (waits) => waits.map((wait) => `- \`${wait.label}\`${wait.description ? `: ${wait.description}` : ""} (${wait.needed_by} needs it)`).join("\n");
function renderWaitingForLabels(waits) {
  return [
    "**Labels to report, not reported yet:** work can't go on past this step without them.",
    renderWaitList(waits),
    'Send them as `labels` (`{"<name>": true}` or false) with the call that moves the work item: when they make the step you are at not apply, with work_item_skip (the step need not be skippable for that); when they make it apply, do the step\'s work and send them with its gate (work_item_gate).'
  ].join("\n");
}
function renderNoLongerApplies(workflow, outcome, resumeBy) {
  return [`**Step no longer applies.** ${outcome.no_longer_applies}`, "", outcome.note, "", renderMove(workflow, outcome, resumeBy)].join("\n");
}
function renderResumed(args) {
  const { item } = args;
  const where = item.pending_gate ? `The ${item.pending_gate.gate} gate of step ${item.pending_gate.stage}.${item.pending_gate.step} is pending. Check work_item_status for its verdict.` : item.pending_skip ? `The skip of step ${item.pending_skip.stage}.${item.pending_skip.step} waits for a decision. Check work_item_status.` : item.status === "delivered" ? "The work item was delivered before keys and post mortems went together: only your workflow post mortem remains. Write it with work_item_deliver({token, post_mortem: {keep, change}}), which closes the work item." : args.outsideSession && item.stage !== null ? `The work item is at step ${item.stage}.${item.step}, which is not in the stages this session works on. Tell Owner, and don't go on.` : renderMove(args.workflow, args.move, item);
  return [
    `# Work item ${args.workItemId} resumed: ${args.name}`,
    "",
    `work_item_id: ${args.workItemId}`,
    `agent_token: ${args.agentToken}`,
    "",
    "This token replaces the earlier one, which no longer works. Keep it to yourself, and pass it to every work tool.",
    `Workflow version ${args.workflow.version}. This session works on ${args.sessionStages}, and stops when the last of them is done.`,
    // An old item already delivered needs no key: its delivery writes only the post mortem.
    ...item.key === null && item.status === "active" ? ["", "The work item has no key: it was started before keys. Set its key before you deliver: work_item_update({token, patch: {key}}), with its ticket's key (create the ticket, or ask Owner for its key)."] : [],
    "",
    renderSessionOutline(args.workflow, args.inSession, { stage: item.stage, step: item.step }),
    ...args.update ? ["", renderUpdate(args.update)] : [],
    "",
    where
  ].join("\n");
}
function renderGateOutcome(workflow, outcome, resumeBy) {
  const at = outcome.stage !== void 0 ? ` (work step ${outcome.stage}.${outcome.step})` : "";
  switch (outcome.verdict) {
    case "accepted":
      return [
        `**Gate accepted** by ${outcome.by}${at}. ${outcome.why ?? ""}`.trim(),
        ...outcome.update ? ["", renderUpdate(outcome.update)] : [],
        "",
        renderMove(workflow, { ...outcome, next: outcome.next, done: outcome.done ?? false }, resumeBy)
      ].join("\n");
    case "rejected":
      return [
        `**Gate rejected** by ${outcome.by}${at}${outcome.rule ? `, citing \`${outcome.rule}\`` : ""}: ${outcome.why ?? ""}`,
        "",
        "A rejection is an impediment: report what got in the way with `work_item_report` (kind impediment), fix it, and hand the gate in again.",
        "",
        renderNext(workflow, outcome.next, false)
      ].join("\n");
    default:
      return `**Gate ${outcome.verdict}**${at}. ${outcome.note ?? ""}`.trim();
  }
}
var renderReported = (kind, position, artifacts = []) => `Recorded your ${kind} report${position.stage !== null ? ` at work step ${position.stage}.${position.step}` : ""}${artifacts.length ? `, with ${artifacts.join(", ")}` : ""}. Carry on.`;
var DELIVERY_EXAMPLE = [
  "```json",
  JSON.stringify(
    {
      token: "<your agent_token>",
      post_mortem: {
        keep: [{ refs: ["step 1.1"], text: "<what in the workflow helped>" }],
        change: [{ refs: ["rule pr 1.1"], text: "<what got in the way, and how to change it>" }]
      }
    },
    null,
    2
  ),
  "```",
  `Keep it short: two or three lines in all. In each keep and change entry, ${FEEDBACK_REFS_HELP}`
].join("\n");
function renderDelivered(answer) {
  if (answer.note) return `**Post mortem recorded** for ${answer.delivered}. ${answer.note}`;
  return [
    `**Delivered** ${answer.delivered}${answer.key ? ` (${answer.key})` : ""}, with your workflow post mortem: the work item is closed.`,
    ...answer.summary !== void 0 ? ["", "**Summary** (your last accepted hand-in):", quoteBlock(answer.summary)] : [],
    "",
    "Drillmaster writes its own post mortem now, and judges the measures."
  ].join("\n");
}
function renderAbandoned(item) {
  const abandoned = item.abandoned;
  const where = abandoned.stage === null ? "past its last step" : `at step ${abandoned.stage}.${abandoned.step}`;
  return [
    `**Abandoned** ${item.work_item_id}${item.key ? ` (${item.key})` : ""} ${where}, with your workflow post mortem: the work item is closed.`,
    "",
    "**Why:**",
    quoteBlock(abandoned.why),
    "",
    `It keeps its key${item.key ? ` ${item.key}` : ""}, and counts in no measure. Drillmaster writes its own post mortem now.`
  ].join("\n");
}
function renderDecidedInChat(lines) {
  return ["**Owner already decided in chat**, as Drillmaster read it. This holds over anything above that still waits for Owner:", ...lines.map((line) => `- ${line}`)].join("\n");
}
function renderWaitingForOwner(waiting) {
  return [
    `**Waiting for Owner's decision.** Owner decides in Owner's own words, in chat or in your own question; Drillmaster reads Owner's answer when work_item_status is called (for a hand-in of the staged change, workflow_stage show).`,
    ...waiting.map(
      (question) => `- ${question.header}: ${question.question}${question.still_waiting_because ? `
  Drillmaster read Owner's latest words and did not decide it: ${question.still_waiting_because}` : ""}`
    )
  ].join("\n");
}
function renderUpdate(update) {
  return [
    `**The work item updated from workflow ${update.from_version} to ${update.to_version}** before this step, as the step allows.`,
    `Kept as done: ${update.kept.length ? `step ${update.kept.join(", ")}` : "no step"}. It resumes at the first step that changed or is still to do.`,
    ...update.went_through?.length ? [`Gone through, as Owner agreed for these changes: step ${update.went_through.join(", ")} (kept as done though changed, or added behind the work item).`] : [],
    "",
    "What changed:",
    ...update.changes
  ].join("\n");
}
function renderSkipOutcome(workflow, outcome, resumeBy) {
  const at = `step ${outcome.stage}.${outcome.step}`;
  switch (outcome.skip) {
    case "accepted":
      return [
        `**Skipped** ${at} (${outcome.by}): ${outcome.why}`,
        ...outcome.update ? ["", renderUpdate(outcome.update)] : [],
        "",
        renderMove(workflow, { ...outcome, next: outcome.next, done: outcome.done ?? false }, resumeBy)
      ].join("\n");
    case "rejected":
      return [`**Skip rejected** by ${outcome.by}: ${outcome.why}`, "", "Do the step.", "", renderNext(workflow, outcome.next, false)].join("\n");
    default:
      return `**Skip of ${at} pending.** ${outcome.note ?? ""}`.trim();
  }
}

// src/core/history.ts
function definitionIn(workflow, guid) {
  const ref = refOfGuid(workflow, guid);
  if (!ref) return void 0;
  const withoutPlacement = (component) => Object.fromEntries(Object.entries(component).filter(([key]) => key !== "guid" && key !== "n" && key !== "steps"));
  switch (ref.kind) {
    case "stage":
      return { kind: ref.kind, name: ref.name, definition: withoutPlacement(workflow.stages.find((stage) => stage.guid === guid)) };
    case "step":
      return { kind: ref.kind, name: ref.name, definition: withoutPlacement(workflow.stages.flatMap((stage) => stage.steps).find((step) => step.guid === guid)) };
    case "policy":
      return { kind: ref.kind, name: ref.name, definition: { name: ref.name } };
    case "rule":
      return { kind: ref.kind, name: ref.name, definition: withoutPlacement(workflow.policies.flatMap((policy) => policy.rules).find((rule) => rule.guid === guid)) };
    case "capture":
      return { kind: ref.kind, name: ref.name, definition: withoutPlacement(workflow.tool_captures.find((capture) => capture.guid === guid)) };
    default: {
      const label = workflow.labels.find((candidate) => candidate.guid === guid);
      return { kind: ref.kind, name: ref.name, definition: label ? withoutPlacement(label) : { labels: workflow.labels.filter((candidate) => candidate.from_input?.guid === guid).map(withoutPlacement) } };
    }
  }
}
function componentHistory(events, guid) {
  const state = foldState(events);
  const labelsInWords = (labels, workItemId) => labels.map((label) => `${labelNameOf(state, state.workItems[workItemId], label.guid, label.name)} ${label.value}`).join(", ");
  const versionEvents = events.filter((event) => event.type === "project_initialized" || event.type === "workflow_changed");
  const versions = [];
  let kind;
  let previous;
  state.versions.forEach((workflow, index) => {
    const event = versionEvents[index];
    const found = definitionIn(workflow, guid);
    const json = found ? canonicalJson(found.definition) : void 0;
    if (!found && previous === void 0) return;
    kind ??= found?.kind;
    const change = !found ? "removed" : previous === void 0 ? "added" : json !== previous ? "changed" : "same";
    if (change === "removed" && versions.at(-1)?.change === "removed") return;
    versions.push({ version: workflow.version, at: event.at, reason: event.type === "workflow_changed" ? event.reason : "Owner's objective", name: found?.name ?? null, definition: found?.definition ?? null, change });
    previous = json;
  });
  if (!kind) return void 0;
  const names = new Set(versions.map((version) => version.name).filter((name) => name !== null));
  const fromInputs = state.versions.flatMap((workflow) => workflow.labels.filter((label) => label.guid === guid || label.from_input?.guid === guid));
  const inputNames = new Set(fromInputs.flatMap((label) => label.from_input ? [label.from_input.name] : []));
  const labelGuids = new Set(fromInputs.map((label) => label.guid));
  const feedback = feedbackOfEvents(events).flatMap(({ event, entries }) => {
    return entries.filter(({ entry }) => entry.refs.some((mention) => mention.guid === guid)).map(({ entry, from, workItemId }) => ({ id: event.id, at: event.at, type: event.type, work_item_id: workItemId, text: `${from}: ${entry.text}` }));
  });
  const activity = events.flatMap((event) => {
    if (event.type !== "reviewer_used" && "step_guid" in event && event.step_guid === guid) {
      const text = event.type === "gate_verdict" ? `${event.accepted ? "accepted" : "rejected"} by ${event.by}: ${event.why}` : event.type === "work_reported" ? `${event.kind}: ${event.text}` : event.type === "step_skip_decided" ? `skip ${event.accepted ? "accepted" : "rejected"} by ${event.by}: ${event.why}` : event.type === "input_set" ? `input ${event.name}: ${event.value}` : event.type === "labels_reported" ? `labels reported: ${labelsInWords(event.labels, event.work_item_id)}` : void 0;
      return text && event.type !== "work_trace" ? [{ id: event.id, at: event.at, type: event.type, work_item_id: event.work_item_id ?? null, text }] : [];
    }
    if (kind === "label" && event.type === "input_set" && (names.has(event.name) || inputNames.has(event.name))) {
      return [{ id: event.id, at: event.at, type: event.type, work_item_id: event.work_item_id, text: `input ${event.name}: ${event.value} (by ${event.by})${event.explanation ? `: ${event.explanation}` : ""}` }];
    }
    const reported = event.type === "labels_reported" ? event.labels.filter((label) => label.guid === guid || labelGuids.has(label.guid)) : [];
    if (kind === "label" && reported.length && event.type === "labels_reported") {
      return [{ id: event.id, at: event.at, type: event.type, work_item_id: event.work_item_id, text: `reported: ${labelsInWords(reported, event.work_item_id)}` }];
    }
    if (kind === "rule" && event.type === "gate_verdict" && event.by !== "owner" && event.rule && [...names].some((name) => event.rule.split(", ").includes(name))) {
      return [{ id: event.id, at: event.at, type: event.type, work_item_id: event.work_item_id, text: `${event.accepted ? "accepted" : "rejected"} by ${event.by}, citing it: ${event.why}` }];
    }
    return [];
  });
  const current = state.workflow ? refOfGuid(state.workflow, guid) : void 0;
  return { guid, kind, current: current ?? null, versions, feedback, activity };
}

// src/core/views.ts
var lastEventAt = (events) => events.at(-1)?.at ?? null;
function summarizeProject(projectId, events) {
  const initEvent = events.find((event) => event.type === "project_initialized");
  if (!initEvent || initEvent.type !== "project_initialized") return void 0;
  const state = foldState(events);
  const items = Object.values(state.workItems);
  return {
    id: projectId,
    dir: initEvent.dir,
    objective: state.workflow.objective.text,
    workflow_version: state.workflow.version,
    work_items: items.length,
    active: items.filter((item) => item.status === "active").length,
    abandoned: items.filter((item) => item.status === "abandoned").length,
    last_activity: lastEventAt(events)
  };
}
var isRetrospectiveOfNow = (event) => event.type === "retrospective_ran" && event.summary !== void 0;
function retrospectiveViewsNewestFirst(state, events) {
  return events.filter(isRetrospectiveOfNow).map((retroEvent) => {
    const retro = state.retros[retroEvent.retro_id];
    const from = events.indexOf(retroEvent);
    const nextRetro = events.findIndex((event, index) => index > from && event.type === "retrospective_ran");
    const applied = events.slice(from + 1, nextRetro === -1 ? void 0 : nextRetro).filter((event) => event.type === "workflow_changed").map((version) => ({ version: version.workflow.version, at: version.at, ...version.staged ? { hand_in: version.staged.hand_in, changes: version.staged.changes } : {} }));
    return {
      retro_id: retroEvent.retro_id,
      at: retroEvent.at,
      work_items: retroEvent.work_items,
      // The summary, and Agent's analysis and proposals (issue #66).
      summary: retroEvent.summary,
      ...retro.noted ? { analysis: retro.noted.analysis, noted_proposals: retro.noted.proposals } : {},
      applied
    };
  }).reverse();
}
function projectView(projectId, events) {
  const summary = summarizeProject(projectId, events);
  if (!summary) return void 0;
  const state = foldState(events);
  const delivered = measureDeliveredItems(events);
  const measuresByItemId = new Map(delivered.map((measured) => [measured.work_item_id, measured]));
  const addedSteps = /* @__PURE__ */ new Map();
  for (const event of events) if (event.type === "work_reported" && event.kind === "added_step") addedSteps.set(event.work_item_id, (addedSteps.get(event.work_item_id) ?? 0) + 1);
  const deliveredItems = [...measuresByItemId.values()];
  const workflow = state.workflow;
  return {
    summary,
    workflow: withoutExperiments(workflow),
    versions: events.filter((event) => event.type === "project_initialized" || event.type === "workflow_changed").map((event, index) => ({
      version: state.versions[index].version,
      at: event.at,
      reason: event.type === "workflow_changed" ? event.reason : "Owner's objective (workflow 0.0.0)",
      workflow: withoutExperiments(state.versions[index])
    })),
    measures: workflow.objective.measures.map((measure) => ({
      name: measure,
      last_5: averageMeasure(lastItemsWithMeasure(deliveredItems, measure), measure),
      all: averageMeasure(deliveredItems, measure),
      per_item: deliveredItems.map((item) => ({ work_item_id: item.work_item_id, issue: item.issue, value: item.values[measure] })),
      by_label: workflow.labels.map((label) => ({ label: label.name, options: splitMeasureByLabel(deliveredItems, measure, label) }))
    })),
    work_items: Object.values(state.workItems).sort((a, b) => b.started_at.localeCompare(a.started_at)).map((item) => ({
      work_item_id: item.work_item_id,
      issue: item.issue,
      status: item.status,
      stage: item.stage,
      step: item.step,
      pending_gate: item.pending_gate,
      workflow_version: item.workflow_version,
      started_at: item.started_at,
      pr: item.pr,
      reports: item.reports,
      traces: item.traces,
      rejections: item.rejections,
      post_mortems: item.post_mortems.filter((author) => author === "agent"),
      measures_judged: item.measures_judged,
      added_steps: addedSteps.get(item.work_item_id) ?? 0,
      measures: measuresByItemId.get(item.work_item_id)?.values ?? null
    })),
    retrospectives: retrospectiveViewsNewestFirst(state, events),
    sessions: Object.values(state.sessions),
    drillmaster_feedback: feedbackOnDrillmaster(events)
  };
}
function withoutSecrets(event) {
  if (event.type === "work_trace") {
    const { raw: _raw, ...trace } = event;
    return trace;
  }
  if (event.type === "work_item_started") {
    const { token_hash: _tokenHash, ...started } = event;
    return started;
  }
  return event;
}
function withoutExperiments(workflow) {
  const { experiments: _experiments, ...rest } = workflow;
  return rest;
}
function timelineEvent(event) {
  if (event.type === "post_mortem_written" && event.author === "drillmaster")
    return event.measured ? [{ id: event.id, at: event.at, type: "measures_judged", work_item_id: event.work_item_id, measured: event.measured, ...event.judged_through ? { judged_through: event.judged_through } : {} }] : [];
  if (event.type === "late_measures_judged") return [{ id: event.id, at: event.at, type: "measures_judged", work_item_id: event.work_item_id, measured: event.measured, judged_through: event.through }];
  if (event.type === "owner_inputs_judged" || event.type === "friction_placed") return [];
  if (event.type === "post_mortem_written" && "experiment_reflections" in event) {
    const { experiment_reflections: _reflections, ...shown } = event;
    return [shown];
  }
  return [event];
}
function workItemView(events, workItemId) {
  const state = foldState(events);
  const item = state.workItems[workItemId];
  if (!item) return void 0;
  const { token_hash: _tokenHash, ...itemWithoutHash } = item;
  const timeline = events.filter((event) => "work_item_id" in event && event.work_item_id === workItemId && !isTokenRecord(event)).flatMap(timelineEvent).map(withoutSecrets);
  const workflow = findVersion(state, item.workflow_version);
  const stepNames = (guids) => guids.map((guid) => (workflow && refOfGuid(workflow, guid)?.name) ?? guid);
  return {
    item: { ...itemWithoutHash, post_mortems: item.post_mortems.filter((author) => author === "agent"), passed_steps: stepNames(item.passed_step_guids), skipped_steps: stepNames(item.skipped_step_guids) },
    workflow: workflow ? withoutExperiments(workflow) : void 0,
    measures: measureDeliveredItems(events).find((measured) => measured.work_item_id === workItemId)?.values ?? null,
    timeline,
    post_mortems: timeline.filter((event) => event.type === "post_mortem_written")
  };
}

// src/core/retroSummary.ts
var SUMMARY_LIST_CAP = 30;
var QUOTED_COMPLAINTS = 3;
var MAX_QUOTED = 300;
var short = (text) => {
  const oneLine = text.replace(/\s+/g, " ").trim();
  return oneLine.length > MAX_QUOTED ? `${oneLine.slice(0, MAX_QUOTED)}...` : oneLine;
};
function capped2(lines) {
  if (lines.length === 0) return ["- none"];
  return lines.length > SUMMARY_LIST_CAP ? [...lines.slice(0, SUMMARY_LIST_CAP), `- and ${lines.length - SUMMARY_LIST_CAP} more`] : [...lines];
}
var stepOf2 = (stage, step) => stage === null ? "delivery" : `step ${stage}.${step}`;
function holdingNote(item, lastActive) {
  const holding = holdingOf(item, lastActive);
  if (holding.stopped) return " (stopped)";
  return holding.held ? ` (${holding.held})` : "";
}
function stoppedLine(item) {
  const stopped = item.stopped;
  const at = stopped.stage === null ? "delivery" : `step ${stopped.stage}.${stopped.step}`;
  return `- ${item.issue} (${item.work_item_id}) at ${at}, ${stopped.implicit ? `left without a stop, ${stopped.at}` : stopped.at}: ${short(stopped.why)}`;
}
function retroSummary(state, events, toolNames) {
  const workflow = state.workflow;
  const lastRetroAt = state.latestRetroId ? state.retros[state.latestRetroId].at : "";
  const since = (at) => at > lastRetroAt;
  const issueOf = (workItemId) => state.workItems[workItemId]?.issue ?? workItemId;
  const versionsNewestFirst = [...state.versions].reverse();
  const delivered = measureDeliveredItems(events).filter((item) => since(item.delivered_at));
  const deliveredLines = delivered.map(
    (item) => `- ${item.issue} (${item.work_item_id}), on workflow ${item.workflow_version}: ${item.values.minutes_per_item} minutes, ${item.values.gate_rejections_per_item} rejections, ${item.values.tool_calls_per_item} tool calls`
  );
  const items = Object.values(state.workItems);
  const abandonedLines = items.filter((item) => item.status === "abandoned" && since(item.abandoned.at)).map((item) => `- ${item.issue} (${item.work_item_id}) at ${stepOf2(item.abandoned.stage, item.abandoned.step)}: ${short(item.abandoned.why)}`);
  const open2 = items.filter((item) => item.status === "active");
  const stoppedLines = open2.filter((item) => item.stopped && since(item.stopped.at)).map(stoppedLine);
  const lastActive = sessionsLastActive(events);
  const refusedTakeUps = events.filter((event) => event.type === "take_up_refused" && since(event.at)).length;
  const openLines = open2.map((item) => `- ${item.issue} (${item.work_item_id}) at ${stepOf2(item.stage, item.step)}, on workflow ${item.workflow_version}${holdingNote(item, lastActive)}`);
  const rejectionsByStep = /* @__PURE__ */ new Map();
  for (const item of delivered) {
    for (const [guid, count2] of Object.entries(item.rejections_by_step)) {
      const label = guid === STEP_NOT_RECORDED ? STEP_NOT_RECORDED : stepLabel(versionsNewestFirst, workflow, guid);
      rejectionsByStep.set(label, (rejectionsByStep.get(label) ?? 0) + count2);
    }
  }
  const byCount = (entries) => entries.sort((a, b) => b[1] - a[1]);
  const stepRejectionLines = byCount([...rejectionsByStep.entries()]).map(([step, count2]) => `- ${step}: ${count2}`);
  const ruleRejectionLines = byCount(Object.entries(rejectionsByRule(delivered))).map(([rule, count2]) => `- rule ${rule}: ${count2}`);
  const skips = /* @__PURE__ */ new Map();
  const skipOf = (stage, step, guid) => {
    const label = guid ? stepLabel(versionsNewestFirst, workflow, guid) : `${stage}.${step}`;
    let counts = skips.get(label);
    if (!counts) skips.set(label, counts = { asked: 0, accepted: 0, declined: 0 });
    return counts;
  };
  for (const event of events) {
    if (!since(event.at)) continue;
    if (event.type === "step_skip_requested") skipOf(event.stage, event.step, event.step_guid).asked++;
    if (event.type === "step_skip_decided" && event.by !== "condition") skipOf(event.stage, event.step, event.step_guid)[event.accepted ? "accepted" : "declined"]++;
  }
  const skipLines = [...skips.entries()].map(([step, counts]) => `- ${step}: ${counts.asked} asked, ${counts.accepted} approved, ${counts.declined} declined`);
  const words2 = /* @__PURE__ */ new Map();
  const wordsOf = (workItemId) => {
    let counts = words2.get(workItemId);
    if (!counts) words2.set(workItemId, counts = { inputs: 0, answers: 0 });
    return counts;
  };
  for (const input of ownerInputsOf(events)) if (input.role === "input" && input.work_item_id && !input.after_delivery && since(input.at)) wordsOf(input.work_item_id).inputs++;
  const drillmasterQuestions = new Set(Object.values(state.ownerAsked).flat());
  for (const event of events) {
    if (event.type !== "work_trace" || !event.work_item_id || !since(event.at)) continue;
    const answers = (event.answers ?? []).filter((answer) => !drillmasterQuestions.has(answer.question));
    if (answers.length) wordsOf(event.work_item_id).answers += answers.length;
  }
  const wordLines = [...words2.entries()].sort((a, b) => b[1].inputs + b[1].answers - (a[1].inputs + a[1].answers)).map(([workItemId, counts]) => `- ${issueOf(workItemId)} (${workItemId}): ${counts.inputs} inputs from Owner, ${counts.answers} answers to your questions`);
  const promptOf = new Map(events.flatMap((event) => event.type === "work_trace" && event.prompt !== void 0 ? [[event.id, event.prompt]] : []));
  const undecidedLines = events.flatMap(
    (event) => event.type === "owner_words_judged" && since(event.at) ? event.judged.flatMap((judged) => judged.undecided_why ? [`- ${judged.question}, after Owner said "${short(promptOf.get(judged.last_words) ?? "")}": ${short(judged.undecided_why)}`] : []) : []
  );
  const scoreboards = scoreboardsOf(events);
  const shownVersions = scoreboards.filter((scoreboard) => scoreboard.version === workflow.version || scoreboard.at !== null && since(scoreboard.at));
  const staged = state.staged;
  const stagedLines = staged ? [
    `- staged, not applied yet (${staged.hand_in ? `hand-in ${staged.hand_in.n}${staged.hand_in.version ? ` for workflow ${staged.hand_in.version}` : ""}, ${staged.hand_in.decided ?? "undecided"}` : "not handed in"}):`,
    ...staged.changes.map((change) => `  - "${change.change}" (purpose: ${short(change.purpose)})`),
    ...staged.note ? [`  - note: ${short(staged.note)}`] : []
  ] : ["- nothing staged"];
  const complaintLines = [...complaintsByTool(events, toolNames).entries()].flatMap(([tool, complaints]) => {
    const recent = complaints.filter((complaint) => since(complaint.at));
    if (!recent.length) return [];
    const newest = [...recent].sort((a, b) => b.at.localeCompare(a.at)).slice(0, QUOTED_COMPLAINTS);
    return [`- ${tool}: ${recent.length} complaints`, ...newest.map((complaint) => `  - ${complaint.issue} (${complaint.source}): ${short(complaint.text)}`)];
  });
  const postMortemLines = events.flatMap((event) => {
    if (event.type !== "post_mortem_written" || event.author !== "agent" || !since(event.at)) return [];
    const entries = (label, list) => list.length ? [`${label}: ${short(list.map((entry) => entry.text).join(" / "))}`] : [];
    const said = [...entries("helped", event.keep), ...entries("got in the way", event.change)].join("; ");
    return [`- ${issueOf(event.work_item_id)} (${event.work_item_id}): ${said || "nothing said"}`];
  });
  return [
    `# What happened ${lastRetroAt ? `since the last retrospective, at ${lastRetroAt}` : "since the project began: this is the first retrospective"}`,
    "",
    `## Work items delivered (${delivered.length})`,
    ...capped2(deliveredLines),
    "",
    `## Work items abandoned (${abandonedLines.length})`,
    ...capped2(abandonedLines),
    "",
    `## Work items stopped and still open (${stoppedLines.length})`,
    ...capped2(stoppedLines),
    "",
    `## Open work items (${openLines.length})`,
    ...capped2(openLines),
    `- take-ups refused because the session held another open work item: ${refusedTakeUps}`,
    "",
    "## Gate rejections on the delivered items, per step",
    ...capped2(stepRejectionLines),
    "",
    "## Gate rejections on the delivered items, per rule",
    ...capped2(ruleRejectionLines),
    "",
    "## Skips, per step",
    ...capped2(skipLines),
    "",
    "## Owner's words on work items",
    ...capped2(wordLines),
    "",
    "## Owner's words Drillmaster left undecided, with why (Owner may have had to say it again)",
    ...capped2(undecidedLines),
    "",
    "## Workflow versions: the ones applied since, and the current one, with their scoreboards and notes",
    ...shownVersions.flatMap(scoreboardLines),
    ...stagedLines,
    "",
    "## Complaints about Drillmaster's tools",
    ...capped2(complaintLines),
    "",
    "## Agent's post mortems",
    ...capped2(postMortemLines)
  ].join("\n");
}

// src/projectLog.ts
import { isDeepStrictEqual } from "node:util";
var readCounter = { full: 0 };
var jsonForm = (event) => JSON.parse(JSON.stringify(event));
function deepFreeze(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const inner of Object.values(value)) deepFreeze(inner);
  }
  return value;
}
var isBeforeInFile = (a, b) => a.at < b.at;
var LogNotLoaded = class extends Error {
};
var ProjectLog = class {
  /**
   * `source`: the repository of a project kept in one (issue #68). Its log holds the repository's
   * events and the buffer's, the store; it stores nothing before both are read, and never takes an
   * event out of memory. Without one, the store is the whole log, as before.
   */
  constructor(store, projectId, check = false, source) {
    this.store = store;
    this.projectId = projectId;
    this.check = check;
    this.source = source;
    this.loadState = source ? "never" : "loaded";
  }
  store;
  projectId;
  check;
  source;
  held = [];
  ids = /* @__PURE__ */ new Set();
  /** The ids a staging event names as its base: such an event, arriving, changes the order before it. */
  bases = /* @__PURE__ */ new Set();
  folded;
  /** The events after `folded.events`, each last in the fold's order when it came. */
  tail = [];
  needsFullFold = true;
  /** The store's size when this log last knew it to hold exactly `events`. */
  recordedSize = 0;
  stale = true;
  version = 0;
  pages = /* @__PURE__ */ new Map();
  queue = Promise.resolve();
  /** The store's file id when this log last knew it to hold exactly `events` (issue #68). */
  recordedIdentity = "";
  /** Where each event sits in the repository, or would once pushed: what orders ties (issue #68). */
  keys = /* @__PURE__ */ new Map();
  nextLine = APPENDED;
  /** The events read from the repository, by load or import: with the buffer, all of memory. */
  fromRepository = /* @__PURE__ */ new Map();
  loadState;
  loading;
  problem;
  /** Whether the log holds the whole project: always without a source; with one, once a load succeeded. */
  get loaded() {
    return this.loadState === "loaded";
  }
  /** Why the last load failed, while the log isn't loaded. */
  get loadProblem() {
    return this.loaded ? void 0 : this.problem;
  }
  isBefore(a, b) {
    if (!this.source) return isBeforeInFile(a, b);
    return compareKeyed(a, this.keyOf(a), b, this.keyOf(b)) < 0;
  }
  keyOf(event) {
    let key = this.keys.get(event.id);
    if (!key) {
      key = keyOfNew(event, this.source?.writer ?? "", this.nextLine++);
      this.keys.set(event.id, key);
    }
    return key;
  }
  sortedByKey(events) {
    return events.sort((a, b) => compareKeyed(a, this.keyOf(a), b, this.keyOf(b)));
  }
  /** Before the first use, the first load; while a load reads the clone, waits for it, but never for a clone made over the network. */
  async ready() {
    if (this.loadState === "never") this.startLoad("first");
    if (this.loadState === "loading") await this.loading;
  }
  /**
   * Reads the repository again, after a failed load: tried once more at once, and with `clone`, that
   * second try clones first. While it clones, the log counts as not loaded. Resolves once it is done.
   */
  retryLoad({ clone }) {
    if (!this.source || this.loaded) return Promise.resolve();
    if (this.loading) return this.loading;
    this.startLoad(clone ? "retry with clone" : "retry");
    return this.loading ?? Promise.resolve();
  }
  startLoad(mode) {
    const run = this.load(mode).finally(() => {
      if (this.loading === run) this.loading = void 0;
    });
    this.loading = run;
  }
  /**
   * Reads the repository and the buffer; a failed read is tried once more at once. The first load
   * clones a project that has no clone yet (the hook shim normally has); a retry with clone counts
   * as not loaded while it runs, so no hook waits for the network.
   */
  async load(mode) {
    this.loadState = "loading";
    const clone = mode !== "retry";
    const attempt = async (withClone) => {
      try {
        const read = await this.source.read({ clone: withClone });
        if (read.ownWaitingFor.length) {
          return { read, problem: `this machine's own events in the Drillmaster repository name ${read.ownWaitingFor.join(", ")}, which main doesn't have` };
        }
        return { read };
      } catch (error) {
        return { problem: error instanceof Error ? error.message : String(error) };
      }
    };
    let outcome = await attempt(mode === "first");
    if (outcome.problem) {
      if (mode === "retry with clone") this.loadState = "cloning";
      outcome = await attempt(clone);
    }
    await this.inQueue(async () => {
      if (outcome.read) this.mergeFromRepository(outcome.read.events);
      this.stale = true;
      await this.sync();
      this.problem = outcome.problem;
      this.loadState = outcome.problem ? "failed" : "loaded";
    });
  }
  /** Adds the repository's events memory lacks, ordered by where they sit there. */
  mergeFromRepository(read) {
    const added = [];
    const heldById = new Map(this.held.map((one) => [one.id, one]));
    for (const { event, key } of read) {
      if (this.fromRepository.has(event.id)) continue;
      this.keys.set(event.id, key);
      const held = heldById.get(event.id);
      if (held) {
        this.fromRepository.set(event.id, held);
        continue;
      }
      const entered = this.entering(event);
      this.fromRepository.set(event.id, entered);
      this.ids.add(event.id);
      heldById.set(event.id, entered);
      added.push(entered);
    }
    this.rebuild([...this.held, ...added]);
  }
  /** Memory as these events, all ordered again and folded in full. */
  rebuild(events) {
    const ordered = this.sortedByKey(events);
    this.ids = new Set(ordered.map((event) => event.id));
    this.bases = new Set(ordered.flatMap((event) => isStagingEvent(event) && event.base ? [event.base] : []));
    this.folded = void 0;
    this.tail = [];
    this.needsFullFold = true;
    this.setEvents(ordered);
  }
  /**
   * Takes events the remote has out of the buffer (issue #68). Memory doesn't change; the buffer's
   * new size and id are taken in at the next look.
   */
  async trim(ids) {
    await this.inQueue(async () => {
      for (const event of this.held) if (ids.has(event.id)) this.fromRepository.set(event.id, event);
    });
    await this.store.remove(this.projectId, ids);
    await this.inQueue(() => this.sync());
  }
  /** The events of the buffer: for a check before a trim. */
  bufferEvents() {
    return this.store.read(this.projectId);
  }
  inQueue(work) {
    const run = this.queue.then(work);
    this.queue = run.catch(() => {
    });
    return run;
  }
  async snapshot() {
    await this.ready();
    return this.inQueue(async () => {
      await this.sync();
      const snapshot = this.current();
      if (this.check) await this.compareWithStore(snapshot);
      return snapshot;
    });
  }
  async events() {
    return (await this.snapshot()).events;
  }
  async state() {
    return (await this.snapshot()).state;
  }
  /** Stores an event and takes it in. A write that fails leaves the log to be read again. */
  async append(event) {
    await this.ready();
    return this.inQueue(async () => {
      if (!this.loaded) throw new LogNotLoaded(this.notLoadedMessage());
      if (this.stale) await this.sync();
      await this.appendOne(event);
    });
  }
  /** Why the log stores nothing now. */
  notLoadedMessage() {
    return `Drillmaster can't read this project's clone of its Drillmaster repository${this.problem ? ` (${this.problem})` : ""}, so it stores nothing until it can. Start a new Claude Code session to try again; if that doesn't help, see the Drillmaster README ("The Drillmaster repository").`;
  }
  /**
   * Takes in the events of `imported` the log doesn't have yet; returns them. With a source they
   * go to memory only, never to the buffer (issue #68); without one, they are stored, in time order.
   */
  async importEvents(imported) {
    await this.ready();
    const keyed = imported.map((one) => "key" in one && "event" in one ? one : { event: one, key: void 0 });
    if (this.source) {
      return this.inQueue(async () => {
        await this.sync();
        const unseen = [...new Map(keyed.filter(({ event }) => !this.ids.has(event.id)).map((one) => [one.event.id, one])).values()];
        const knownHere = keyed.filter(({ event }) => this.ids.has(event.id) && !this.fromRepository.has(event.id));
        if (knownHere.length) {
          const byId = new Map(this.held.map((one) => [one.id, one]));
          for (const { event } of knownHere) this.fromRepository.set(event.id, byId.get(event.id));
        }
        if (unseen.length === 0) return [];
        const entered = unseen.map(({ event, key }) => {
          const one = this.entering(event);
          if (key) this.keys.set(one.id, key);
          this.fromRepository.set(one.id, one);
          return one;
        });
        for (const event of this.sortedByKey([...entered])) this.take(event);
        return entered;
      });
    }
    const events = keyed.map(({ event }) => event);
    return this.inQueue(async () => {
      await this.sync();
      const unseen = [...new Map(events.filter((event) => !this.ids.has(event.id)).map((event) => [event.id, event])).values()];
      unseen.sort((a, b) => isBeforeInFile(a, b) ? -1 : isBeforeInFile(b, a) ? 1 : 0);
      for (const event of unseen) if (!this.ids.has(event.id)) await this.appendOne(event);
      return unseen;
    });
  }
  /** A page made from a snapshot, made again only when the events changed. */
  async page(key, make) {
    const snapshot = await this.snapshot();
    const cached = this.pages.get(key);
    if (cached && cached.version === snapshot.version) return cached.value;
    const value = make(snapshot);
    if (snapshot.version === this.version) this.pages.set(key, { version: snapshot.version, value });
    return value;
  }
  async appendOne(event) {
    try {
      const before = await this.store.size(this.projectId);
      const identity = await this.store.identity(this.projectId);
      await this.store.append(this.projectId, event);
      const after = await this.store.size(this.projectId);
      const identityAfter = await this.store.identity(this.projectId);
      const sameFile = identity === this.recordedIdentity || before === 0 && this.recordedSize === 0;
      if (before === this.recordedSize && sameFile && after - before === this.store.sizeOf(event)) {
        this.recordedSize = after;
        this.recordedIdentity = identityAfter;
        this.take(this.entering(event));
        return;
      }
    } catch (error) {
      this.stale = true;
      throw error;
    }
    this.stale = true;
    await this.sync();
  }
  entering(event) {
    const entered = migrateEvent(jsonForm(event));
    return this.check ? deepFreeze(entered) : entered;
  }
  /** Places an event where a read would put it. */
  take(event) {
    if (this.source) this.keyOf(event);
    const events = this.held;
    const last = events.at(-1);
    let next;
    if (!last || !this.isBefore(event, last)) {
      next = [...events, event];
      if (this.bases.has(event.id)) this.needsFullFold = true;
      else this.tail.push(event);
    } else {
      let index = events.length;
      while (index > 0 && this.isBefore(event, events[index - 1])) index--;
      next = [...events.slice(0, index), event, ...events.slice(index)];
      this.needsFullFold = true;
    }
    this.ids.add(event.id);
    if (isStagingEvent(event) && event.base) this.bases.add(event.base);
    this.setEvents(next);
  }
  setEvents(events) {
    this.held = this.check ? Object.freeze(events) : events;
    this.version++;
    this.pages.clear();
  }
  /**
   * Reads the log again when the store holds what this log didn't write. Without a source the
   * store is the whole log, and memory becomes what it holds. With one, the store is the buffer:
   * what it holds that memory lacks is added, and nothing leaves memory (issue #68).
   */
  async sync() {
    if (!this.stale && await this.store.size(this.projectId) === this.recordedSize && await this.store.identity(this.projectId) === this.recordedIdentity) return;
    for (let attempt = 1; ; attempt++) {
      const before = await this.store.size(this.projectId);
      const identity = await this.store.identity(this.projectId);
      const read = await this.store.read(this.projectId);
      const after = await this.store.size(this.projectId);
      if (before !== after && attempt < 3) continue;
      readCounter.full++;
      const entered = (event) => {
        const one = migrateEvent(this.store.readsJson ? event : jsonForm(event));
        return this.check ? deepFreeze(one) : one;
      };
      this.recordedSize = after;
      this.recordedIdentity = identity;
      this.stale = before !== after;
      if (this.source) {
        const added = read.filter((event) => !this.ids.has(event.id)).map(entered);
        if (added.length) {
          for (const event of added) this.keyOf(event);
          this.rebuild([...this.held, ...added]);
        }
        return;
      }
      const events = read.map(entered);
      this.ids = new Set(events.map((event) => event.id));
      this.bases = new Set(events.flatMap((event) => isStagingEvent(event) && event.base ? [event.base] : []));
      this.folded = void 0;
      this.tail = [];
      this.needsFullFold = true;
      this.setEvents(events);
      return;
    }
  }
  /** The snapshot of the current events: their state is applied from the last one, or folded in full. */
  current() {
    const events = this.held;
    if (this.folded?.events !== events) {
      let state;
      if (this.needsFullFold || !this.folded) state = foldState(events);
      else if (this.tail.every((event) => event.type === "work_trace")) {
        state = this.folded.state;
        for (const event of this.tail) if (event.type === "work_trace") state = withTrace(state, event);
      } else {
        state = structuredClone(this.folded.state);
        for (const event of this.tail) applyEvent(state, event);
      }
      if (this.check) deepFreeze(state);
      registerFold(events, state);
      this.folded = { events, state };
      this.tail = [];
      this.needsFullFold = false;
    }
    return { events, state: this.folded.state, version: this.version };
  }
  async compareWithStore(snapshot) {
    const buffer = (await this.store.read(this.projectId)).map((event) => migrateEvent(jsonForm(event)));
    const fresh = this.source ? this.sortedByKey([...new Map([...buffer, ...this.fromRepository.values()].map((event) => [event.id, event])).values()]) : buffer;
    const difference = firstDifference(snapshot, fresh);
    if (difference) throw new Error(`Drillmaster's in-memory log of project ${this.projectId} differs from its store: ${difference}`);
  }
};
function firstDifference(snapshot, fresh) {
  if (snapshot.events.length !== fresh.length) return `${snapshot.events.length} events in memory, ${fresh.length} in the store`;
  const index = snapshot.events.findIndex((event, i) => !isDeepStrictEqual(event, fresh[i]));
  if (index >= 0) return `event ${index}: ${JSON.stringify(snapshot.events[index])} in memory, ${JSON.stringify(fresh[index])} in the store`;
  return stateDifference(snapshot.state, replay(fresh));
}
function stateDifference(held, state) {
  const snapshot = { state: held };
  if (isDeepStrictEqual(snapshot.state, state)) return void 0;
  const field = Object.keys(state).find((key) => !isDeepStrictEqual(snapshot.state[key], state[key]));
  if (field === "workItems") {
    const item = Object.keys({ ...state.workItems, ...snapshot.state.workItems }).find((id) => !isDeepStrictEqual(snapshot.state.workItems[id], state.workItems[id]));
    return `state.workItems.${item}: ${JSON.stringify(snapshot.state.workItems[item])} in memory, ${JSON.stringify(state.workItems[item])} folded afresh`;
  }
  return `state.${String(field)}: ${JSON.stringify(field && snapshot.state[field])} in memory, ${JSON.stringify(field && state[field])} folded afresh`;
}

// src/app.ts
var MEASURES_TIMEOUT_MS = 18e4;
var MAX_JUDGED_AT_ONCE = 5;
var RETROSPECTIVE_TIMEOUT_MS = 3e5;
var MAX_ARTIFACTS = 10;
var NO_WORKFLOW_YET = "This project has no workflow yet. Owner sets the objective first (/drillmaster:setup, which calls workflow_setup).";
var NOT_A_PROJECT = "This folder is not a Drillmaster project: it has no .drillmaster file. Owner sets it up with /drillmaster:setup, which is the only thing Drillmaster does here until then.";
var UNKNOWN_TOKEN = "Unknown token. Use the agent_token that work_item_start or work_item_resume returned last.";
var UserError = class extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
  status;
};
var hashToken = (token) => createHash2("sha256").update(token).digest("hex");
var StageRefArg = external_exports.union([external_exports.string().min(1), external_exports.number().int().positive()]).transform(String);
var StepRefArg = external_exports.string().min(1);
var WorkflowGetArgs = external_exports.object({
  stage: StageRefArg.optional(),
  full: external_exports.boolean().optional(),
  version: external_exports.union([external_exports.string(), external_exports.number().int().nonnegative()]).optional()
}).strict();
var tokenField = external_exports.string().min(1);
var textField = external_exports.string().min(1);
var LabelsArg = external_exports.record(external_exports.string().min(1), external_exports.boolean());
var ArtifactsArg = external_exports.array(textField).max(MAX_ARTIFACTS);
var WorkItemStartArgs = external_exports.object({ key: external_exports.string(), title: external_exports.string(), description: textField, labels: LabelsArg.optional(), target_stage: StageRefArg.optional() }).strict();
var WorkItemResumeArgs = external_exports.object({ key: external_exports.string().optional(), work_item_id: external_exports.string().min(1).optional(), target_stage: StageRefArg.optional() }).strict();
var WorkItemUpdateArgs = external_exports.object({ token: tokenField, patch: external_exports.object({ key: external_exports.string().optional(), title: external_exports.string().optional(), description: textField.optional() }).strict(), why: external_exports.string().optional() }).strict();
var WorkItemSkipArgs = external_exports.object({ token: tokenField, step: StepRefArg, why: textField, labels: LabelsArg.optional() }).strict();
var WorkItemReportArgs = external_exports.object({ token: tokenField, kind: external_exports.enum(REPORT_KINDS), text: textField, step: StepRefArg.optional(), why: external_exports.string().optional(), artifacts: ArtifactsArg.optional() }).strict();
var WorkItemGateArgs = external_exports.object({
  token: tokenField,
  step: StepRefArg,
  text: textField,
  self_check_report: external_exports.array(external_exports.object({ rule: external_exports.string().min(1), accepted: external_exports.boolean(), evidence: textField }).strict()).default([]),
  labels: LabelsArg.optional(),
  artifacts: ArtifactsArg.optional()
}).strict();
var PostMortemArg = external_exports.object({ keep: external_exports.array(FeedbackInput), change: external_exports.array(FeedbackInput), experiment_reflections: external_exports.array(external_exports.unknown()).optional() }).strict();
function postMortemOf(postMortem) {
  if (postMortem.experiment_reflections !== void 0) throw new UserError("post_mortem is {keep, change}; drop experiment_reflections.");
  return postMortem;
}
var WorkItemDeliverArgs = external_exports.object({ token: tokenField, post_mortem: PostMortemArg }).strict();
var WorkItemStopArgs = external_exports.object({ token: tokenField, why: external_exports.string() }).strict();
var WorkItemAbandonArgs = external_exports.object({ key: external_exports.string().optional(), work_item_id: external_exports.string().min(1).optional(), why: external_exports.string(), post_mortem: PostMortemArg }).strict();
var SetupArgs = external_exports.object({
  objective: external_exports.string().min(1),
  measures: external_exports.array(external_exports.string()).min(1),
  define_measures: external_exports.array(external_exports.unknown()).optional(),
  drillmaster_repository: external_exports.string().min(1),
  folder: external_exports.string().regex(/^[A-Za-z0-9_-]+$/, "a folder name has letters, digits, _ and - only").optional()
}).strict();
var RetroArgs = external_exports.object({ retro_id: external_exports.string().min(1).optional(), analysis: external_exports.string().min(1).optional(), proposals: external_exports.array(FeedbackInput).optional() }).strict().refine((args) => args.analysis === void 0 === (args.proposals === void 0), "Record a retrospective with both analysis and proposals: workflow_retrospective({retro_id, analysis, proposals}).").refine((args) => args.retro_id !== void 0 || args.analysis === void 0, "Name the retrospective you record: workflow_retrospective({retro_id, analysis, proposals}).");
var OpenItemsArg = external_exports.enum(["redo", "go_through"]);
var ChangeNumber = external_exports.number().int().positive();
var OpsArg = external_exports.array(external_exports.unknown()).min(1);
var PATCHED_FIELDS = ["change", "purpose", "ops", "open_items"];
var PatchArg = external_exports.object({ change: external_exports.string().min(1).optional(), purpose: external_exports.string().min(1).optional(), ops: OpsArg.optional(), open_items: OpenItemsArg.optional() }).strict().refine((patch) => Object.keys(patch).length > 0, `A patch changes at least one of ${PATCHED_FIELDS.slice(0, -1).join(", ")} and ${PATCHED_FIELDS.at(-1)}.`);
var StageArgs = external_exports.discriminatedUnion("action", [
  external_exports.object({ action: external_exports.literal("add"), change: external_exports.string().min(1), purpose: external_exports.string().min(1), ops: OpsArg, open_items: OpenItemsArg }).strict(),
  external_exports.object({ action: external_exports.literal("patch"), n: ChangeNumber, patch: PatchArg }).strict(),
  external_exports.object({ action: external_exports.literal("remove"), n: ChangeNumber }).strict(),
  external_exports.object({ action: external_exports.literal("show") }).strict(),
  external_exports.object({ action: external_exports.literal("hand_in") }).strict(),
  external_exports.object({ action: external_exports.literal("rebase"), changes: external_exports.array(external_exports.object({ n: ChangeNumber, ops: OpsArg }).strict()).optional() }).strict(),
  external_exports.object({ action: external_exports.literal("apply") }).strict(),
  external_exports.object({ action: external_exports.literal("drop") }).strict(),
  external_exports.object({ action: external_exports.literal("note"), text: external_exports.string() }).strict()
]);
var PATCH_CALL = 'workflow_stage({action: "patch", n, patch: {change?, purpose?, ops?, open_items?}})';
function refusalOfOldCall(toolName, toolArgs) {
  const args = typeof toolArgs === "object" && toolArgs !== null ? toolArgs : {};
  if (isOldToolName(toolName)) return refusalOfOldTool(toolName);
  const oldFields = Object.keys(OLD_FIELDS[toolName] ?? {}).filter((field) => field in args);
  if (oldFields.length) {
    return `${toolName} takes no ${oldFields.join(", ")} now: ${oldFields.map((field) => OLD_FIELDS[toolName][field]).join("; ")}. Call ${WORK_CALLS[toolName]}.`;
  }
  if (toolName === "workflow_retrospective" && "action" in args) {
    return args.action === "setup" ? "workflow_retrospective has no setup action now: call workflow_setup({objective, measures, define_measures?, drillmaster_repository, folder?}). The retrospective itself is workflow_retrospective({})." : "workflow_retrospective takes no action now: call workflow_retrospective({}) to run it, workflow_retrospective({retro_id}) to read one, or workflow_retrospective({retro_id, analysis, proposals}) to record your analysis and proposals.";
  }
  if (toolName !== "workflow_stage") return void 0;
  if (args.action === "amend") return `workflow_stage has no amend action now: call ${PATCH_CALL}, giving only what changes.`;
  const outside = PATCHED_FIELDS.filter((field) => field in args);
  if (args.action === "patch" && outside.length) return `A patch takes what changes in \`patch\`: ${PATCH_CALL}, not ${outside.join(", ")} beside it.`;
  return void 0;
}
var WORK_CALLS = {
  work_item_start: "work_item_start({key, title, description, labels?, target_stage?})",
  work_item_resume: "work_item_resume({key} or {work_item_id}, with target_stage? beside it)",
  work_item_update: "work_item_update({token, patch: {key?, title?, description?}, why?})",
  work_item_skip: "work_item_skip({token, step, why, labels?})",
  work_item_report: "work_item_report({token, kind, text, step?, why?, artifacts?})",
  work_item_gate: "work_item_gate({token, step, text, self_check_report?, labels?, artifacts?})",
  work_item_deliver: "work_item_deliver({token, post_mortem: {keep, change}})",
  work_item_abandon: "work_item_abandon({key} or {work_item_id}, with why and post_mortem beside it)",
  work_item_stop: "work_item_stop({token, why})",
  work_item_status: "work_item_status({token} or {key} or {work_item_id}, with stage? or step? beside it)"
};
var KEY_AND_TITLE = "the work item's key goes in `key` (its ticket's, such as KEE-12 or #12) and what it is in `title`";
var TARGET_STAGE = "`target_stage` names the last stage this session works on (left out, the whole work item)";
var LABELS = 'labels are `labels: {"<name>": true}` or false';
var IN_TEXT = "the report's `text` says it: a decision's what was chosen and by whom, a question's what was asked and answered";
var NO_DELIVERY_FIELDS = "the summary is your last accepted gate hand-in, and artifacts go with work_item_report and work_item_gate";
var OLD_FIELDS = {
  work_item_start: { issue: KEY_AND_TITLE, stages: TARGET_STAGE, inputs: LABELS },
  work_item_resume: { issue: "a work item resumes by its `key`, or by its `work_item_id`", stages: TARGET_STAGE },
  work_item_report: { chosen: IN_TEXT, by: IN_TEXT, asked: IN_TEXT, answer: IN_TEXT },
  work_item_gate: { self_check: "the self checks are `self_check_report`", inputs: LABELS },
  work_item_deliver: { pr: NO_DELIVERY_FIELDS, summary: NO_DELIVERY_FIELDS, artifacts: NO_DELIVERY_FIELDS, keep: "the post mortem goes in `post_mortem`", change: "the post mortem goes in `post_mortem`", experiment_reflections: "post_mortem is {keep, change}; drop experiment_reflections" },
  work_item_status: { last: "work_item_status gives the reports at a step or stage with `step` or `stage`" }
};
function refusalOfOldTool(toolName) {
  const now = OLD_TOOL_NAMES[toolName];
  if (!WORK_CALLS[now]) {
    return `${toolName} is gone: labels come with the call that moves the work item, as \`labels: {"<name>": true}\` or false on ${WORK_CALLS.work_item_start}, ${WORK_CALLS.work_item_gate} or ${WORK_CALLS.work_item_skip}. Argue them in a decision report (work_item_report) before the call.`;
  }
  const why = now === "work_item_deliver" ? " Delivery and your post mortem are one call now." : "";
  return `${toolName} is now ${now}: the work tools are work_item_* (issue #39).${why} Call ${WORK_CALLS[now]}.`;
}
var WorkItemStatusArgs = external_exports.object({ token: tokenField.optional(), key: external_exports.string().min(1).optional(), work_item_id: external_exports.string().min(1).optional(), stage: StageRefArg.optional(), step: StepRefArg.optional() }).strict();
var WorkItemFindArgs = external_exports.object({
  text: external_exports.string().optional(),
  keys: external_exports.array(external_exports.string().min(1)).optional(),
  states: external_exports.array(external_exports.enum(ITEM_STATES)).optional(),
  at: external_exports.array(external_exports.string().min(1)).optional(),
  waiting: external_exports.array(external_exports.enum(WAITING_FOR)).optional(),
  labels: external_exports.record(external_exports.string().min(1), external_exports.boolean().nullable()).optional(),
  limit: external_exports.number().int().min(1).max(MAX_LIMIT).optional()
}).strict();
var QueryLogsArgs = external_exports.object({
  kinds: external_exports.array(external_exports.string().min(1)).optional(),
  ids: external_exports.array(external_exports.string().min(1)).optional(),
  items: external_exports.array(external_exports.string().min(1)).optional(),
  item_less: external_exports.boolean().optional(),
  steps: external_exports.array(external_exports.string().min(1)).optional(),
  rules: external_exports.array(external_exports.string().min(1)).optional(),
  versions: external_exports.array(external_exports.string().min(1)).optional(),
  sessions: external_exports.array(external_exports.string().min(1)).optional(),
  retro: external_exports.string().min(1).optional(),
  retro_items: external_exports.string().min(1).optional(),
  roles: external_exports.array(external_exports.string().min(1)).optional(),
  after_delivery: external_exports.boolean().optional(),
  from: external_exports.string().min(1).optional(),
  to: external_exports.string().min(1).optional(),
  text: external_exports.string().optional(),
  accepted: external_exports.boolean().optional(),
  failed: external_exports.boolean().optional(),
  report_kinds: external_exports.array(external_exports.string().min(1)).optional(),
  tools: external_exports.array(external_exports.string().min(1)).optional(),
  by: external_exports.array(external_exports.string().min(1)).optional(),
  view: external_exports.enum(["records", "counts", "measures"]).optional(),
  count_by: external_exports.enum(COUNT_BY).optional(),
  sum: external_exports.enum(["tokens", "cost"]).optional(),
  sort_by: external_exports.string().min(1).optional(),
  newest_first: external_exports.boolean().optional(),
  limit: external_exports.number().int().min(1).max(MAX_LIMIT2).optional(),
  next: external_exports.string().min(1).optional(),
  full: external_exports.boolean().optional(),
  artifact: external_exports.object({ item: external_exports.string().min(1), name: external_exports.string().min(1) }).strict().optional()
}).strict();
var WorkflowFindArgs = external_exports.object({ refs: external_exports.array(external_exports.string().min(1)).optional(), text: external_exports.string().optional(), version: external_exports.union([external_exports.string(), external_exports.number().int().nonnegative()]).optional() }).strict();
var FIND_POINTER = "work_item_find finds work items by words, in any state.";
var MARKDOWN_FIELDS = "Text fields are markdown: paragraphs, lists, `code` for paths, commands and names, **bold** for what matters.";
var MARKDOWN = "Markdown.";
var tokenProperty = { token: { type: "string", description: "Your agent_token from work_item_start or work_item_resume." } };
var targetStageProperty = {
  type: "string",
  description: "The last work stage this session works on, by number or by a name that matches one stage (workflow_get lists them): the session works from where the work item is through the end of that stage. Leave it out to work on the whole work item."
};
var labelsProperty = (where) => ({
  type: "object",
  additionalProperties: { type: "boolean" },
  description: `Labels of the work item you report ${where}, by name (workflow_get lists them), each true or false: a patch of what you reported before. A stage or step whose if needs a label not reported waits for it. Drillmaster checks the labels a call adds or changes; argue them in a decision report (work_item_report) before the call.`
});
var artifactsProperty = {
  type: "array",
  items: { type: "string" },
  maxItems: MAX_ARTIFACTS,
  description: `Paths of files in the work folder that show the result, such as screenshots, the changed source and tests, or a diff: ${ACCEPTED_ARTIFACTS}, at most ${MAX_ARTIFACT_BYTES / 1024 / 1024} MB each, not ignored by git.`
};
var feedbackItemSchema = {
  type: "object",
  properties: { refs: { type: "array", items: { type: "string" }, description: 'What it is about, e.g. "step 1.2", "rule pr 1.1", "tool work_item_deliver".' }, text: { type: "string", description: MARKDOWN } },
  required: ["refs", "text"]
};
var postMortemProperty = (description) => ({
  type: "object",
  description,
  properties: {
    keep: { type: "array", items: feedbackItemSchema, description: "What in the workflow helped: a line or two." },
    change: { type: "array", items: feedbackItemSchema, description: "What got in the way, and how to change it: a line or two." }
  },
  required: ["keep", "change"]
});
var selfCheckProperty = {
  type: "array",
  description: "Exactly one entry per rule the gate checks.",
  items: {
    type: "object",
    properties: { rule: { type: "string", description: 'The rule reference, e.g. "test 1.1".' }, accepted: { type: "boolean" }, evidence: { type: "string", description: `What shows it, e.g. a command and its output. ${MARKDOWN}` } },
    required: ["rule", "accepted", "evidence"]
  }
};
var TOOLS = [
  {
    name: "workflow_get",
    description: "Describes the workflow, which is the same for everyone in the project. With no arguments: Owner's objective and measures, the work stages with their purpose and when they apply (if), the work item labels, the current version's scoreboard (the work items delivered on it, each measure's average with the change from the version before and how many items it rests on, and rejections and judged occurrences per step), and the project's key pattern when it sets one (key_pattern: a new work item's key matches it whole). With `stage`: that work stage's work steps, each with its instruction, its work gate, the full text of the rules it checks, and what to report. With `full`: the whole workflow. With `version`: an earlier workflow version, e.g. \"1.0.0\".",
    inputSchema: {
      type: "object",
      properties: {
        stage: { type: "string", description: 'The work stage, by number, e.g. "1".' },
        full: { type: "boolean", description: "Return the whole workflow." },
        version: { type: "string", description: "An earlier workflow version (major.minor.patch); 0.0.0 is the first." }
      }
    }
  },
  {
    name: "workflow_find",
    description: [
      "Returns the parts of the workflow that refs name or words find, each with its full text and its links both ways: the steps that check a rule, the stages and steps whose if reads a label, a step's stage, its rules with their text, a stage's steps, a policy's rules. It changes nothing.",
      "Use it to read the part a ref names (in a retrospective finding, a refusal or Owner's feedback), to check a ref before you put it in feedback, and to see what checks a rule or reads a label before a staged change.",
      '`refs`: parts by reference, e.g. "rule pr 1.1", "step 2.1", "stage 2", "policy pr", "label ui", "capture tests". `text`: words that must each appear, without case, in one part\'s text. `version`: an earlier workflow version, e.g. "1.0.0"; the latest by default.',
      "Give refs, text or both: the parts the refs name, in their order, then those the words find. workflow_get describes the whole workflow, or one stage."
    ].join(" "),
    inputSchema: {
      type: "object",
      properties: {
        refs: { type: "array", items: { type: "string" }, description: 'References to parts, e.g. ["rule pr 1.1", "step 2.1", "label ui"].' },
        text: { type: "string", description: 'Words to find, e.g. "npm test": each must appear in one part.' },
        version: { type: "string", description: "An earlier workflow version (major.minor.patch); the latest by default." }
      }
    }
  },
  {
    name: "workflow_setup",
    description: [
      `Once per project, when Owner sets the objective. Creates workflow 0.0.0, which holds only the objective and its measures, in the Drillmaster repository, and writes .drillmaster in the work folder. A measure is one Drillmaster counts (${Object.keys(COUNTED_MEASURES).join(", ")}) or one in define_measures, which Drillmaster judges for each delivered work item from its definition.`,
      MARKDOWN_FIELDS
    ].join("\n"),
    inputSchema: {
      type: "object",
      properties: {
        objective: { type: "string", description: `What Owner wants Drillmaster to achieve with the workflow. ${MARKDOWN}` },
        measures: { type: "array", items: { type: "string" }, description: "The names of the measures of the objective: counted ones, and ones in define_measures." },
        define_measures: {
          type: "array",
          description: "The measures Drillmaster judges, each counting something that should not happen (lower is better).",
          items: {
            type: "object",
            properties: {
              name: { type: "string", description: 'In plain words, e.g. "policy friction".' },
              short: { type: "string", description: 'What its ring on the viewer says before the count: 1 to 3 capital letters, e.g. "PF".' },
              color: { type: "string", enum: [...MEASURE_COLORS], description: "The colour the viewer draws it in." },
              definition: { type: "string", description: `What counts as one occurrence, in Owner's words. ${MARKDOWN}` },
              show: { type: "boolean", description: "Whether the viewer's pages show where it happened." }
            },
            required: ["name", "short", "color", "definition", "show"]
          }
        },
        drillmaster_repository: { type: "string", description: "The private git repository (URL or path) that keeps the project's workflow and history: the Drillmaster repository." },
        folder: { type: "string", description: "The project's folder in the Drillmaster repository (default: the work folder's name). One repository can hold several projects." }
      },
      required: ["objective", "measures", "drillmaster_repository"]
    }
  },
  {
    name: "workflow_retrospective",
    description: [
      "Owner calls for it: it looks at what has happened since the last retrospective, and you analyse it with Owner and propose changes. It changes nothing.",
      "- {}: runs it and returns a summary built from the log, at once: the work items delivered, abandoned and stopped, rejections per step and rule, skips, Owner's words on work items, the scoreboards and notes of the workflow versions since the last retrospective and of the current one, what is staged, complaints about Drillmaster's tools, and Agent's post mortems. Its `query` names the filters that read the records behind each line with query_logs: `retro` (its time window) and `retro_items` (the work items it counts). Dig into single work items with work_item_find and work_item_status.",
      '- {retro_id, analysis, proposals}: records your analysis and proposals (a list of {refs, text}, each naming what it is about, e.g. "step 1.2") once you have talked them through with Owner; recording again replaces them. {retro_id}: reads a retrospective as recorded.',
      "Changing the workflow is its own flow, apart from the retrospective: /drillmaster:stage-workflow-change stages the changes Owner wants, and /drillmaster:commit-workflow-changes hands them in for Owner's approval. It can run at any time, and leaves a staged change as it is.",
      MARKDOWN_FIELDS
    ].join("\n"),
    inputSchema: {
      type: "object",
      properties: {
        retro_id: { type: "string", description: "The retrospective to read or record, retro_..." },
        analysis: { type: "string", description: `What you and Owner see in what happened. ${MARKDOWN}` },
        proposals: { type: "array", items: feedbackItemSchema, description: "The changes you propose, each naming what it is about." }
      }
    }
  },
  {
    name: "workflow_stage",
    description: [
      'Only for changes to the Drillmaster workflow (its stages, steps, gates, policies, rules, labels). When Owner says "stage" about files, code or a commit, Owner means git: use git, not this tool. When it is unclear which Owner means, ask.',
      "The staged change: the changes to the Drillmaster workflow that Owner asked for or said yes to, staged one by one in a dialogue at any time (/drillmaster:stage-workflow-change), then handed in, approved by Owner and applied together as one workflow version (/drillmaster:commit-workflow-changes). Each version keeps a scoreboard of how work went on it. It is apart from any retrospective: a retrospective's proposals are only what Owner may ask for. One staged change per project, kept between sessions and machines; Owner sees the Drillmaster workflow after it, marked, on the viewer's process page.",
      `- add {change, purpose, ops, open_items}: stage one change to the Drillmaster workflow, in Owner's words where you can: a one-line change, its purpose (the impediment it removes or the better way it delivers), its workflow operations, and what it means for open work items: "redo" (they go back through the steps it touched, at a step that allows the update) or "go_through" (they take it at their next step and keep the steps they passed). Ask Owner which, when it is not clear.`,
      `  A change to the Drillmaster workflow is staged only on Owner's own words: Drillmaster reads whether Owner asked for this change, or said yes when you asked ("Do you want to change the Drillmaster workflow: <change>?"). A yes stages one change; a line of Owner's that names several changes stages each. Without that, add, patch and remove are refused, and the edit waits as your question: ask it, and Owner's yes stages it at your next workflow_stage call (any action); Owner's no ends it. Never stage a change to the Drillmaster workflow you thought of yourself before Owner said yes to it. Operations over 10000 characters are refused: split the change.`,
      "- patch {n, patch: {change?, purpose?, ops?, open_items?}}: change staged change n of the Drillmaster workflow: only what patch gives changes, and the other changes stay exactly as they are. remove {n}: take staged change n out. Each needs Owner's words, as add does.",
      "  Each change's operations see the workflow as the changes before it leave it. An edit that makes a later change point at another stage, step or rule than before is refused, naming the changes to fix.",
      "- show: the staged change to the Drillmaster workflow, each change with its level, the hand-in, where Owner's approval stands, and your question that waits for Owner. It reads Owner's words on them first.",
      `- hand_in: when Owner is happy with it, hand it to Owner as hand-in N, which makes workflow x.y.z (as /drillmaster:commit-workflow-changes does). Drillmaster reviews it (what it sees wrong or missing, the open work items it makes wait). Show Owner the changes, the note and the review. Owner approves it in Owner's own words by naming the version it makes ("approve workflow 0.4.0") or its number ("yes to hand-in 3"); a no or a change request sends it back. Any edit after it withdraws it. Refused while Owner's approval of the last hand-in waits to be applied.`,
      "- rebase {changes?: [{n, ops}]}: when the Drillmaster workflow changed under the staged change (another machine applied a version first), give the operations of every change whose references moved. A rebase only moves references: each change must do on the new workflow exactly what it did before, or the rebase is refused; then take that change out and add it again, each with Owner's yes.",
      "- apply: applies the hand-in Owner approved as one workflow version (the version it names), with its note.",
      `- note {text}: the version's note: what Owner expects from it, or what to watch, in Owner's words. Set it only when Owner gives one; "" removes it. It withdraws a hand-in, as an edit does.`,
      "- drop: throws the staged change to the Drillmaster workflow away, once Owner said so in Owner's own words since its last edit.",
      MARKDOWN_FIELDS,
      "",
      WORKFLOW_OP_REFERENCE
    ].join("\n"),
    inputSchema: {
      type: "object",
      properties: {
        action: { type: "string", enum: ["add", "patch", "remove", "show", "hand_in", "rebase", "apply", "drop", "note"] },
        text: { type: "string", description: `note: what Owner expects from the version, or what to watch; "" removes it. ${MARKDOWN}` },
        n: { type: "integer", minimum: 1, description: "patch, remove: the change, counted from 1." },
        change: { type: "string", description: "add: the change to the Drillmaster workflow in one line, in Owner's words where you can. Markdown, one line." },
        purpose: { type: "string", description: `add: the impediment it removes or the better way it delivers. ${MARKDOWN}` },
        ops: { type: "array", items: { type: "object" }, description: "add: the workflow operations that make the change, in order." },
        open_items: { type: "string", enum: ["redo", "go_through"], description: "add: what the change means for open work items." },
        patch: {
          type: "object",
          description: "patch: what changes in change n, at least one field; the fields it leaves out stay as they are.",
          properties: {
            change: { type: "string", description: "The change in one line, in Owner's words where you can. Markdown, one line." },
            purpose: { type: "string", description: `The impediment it removes or the better way it delivers. ${MARKDOWN}` },
            ops: { type: "array", items: { type: "object" }, description: "All the workflow operations that make the change, in order: they replace its operations." },
            open_items: { type: "string", enum: ["redo", "go_through"], description: "What the change means for open work items." }
          }
        },
        changes: {
          type: "array",
          description: "rebase: the changes whose operations you rewrote for the workflow as it is now.",
          items: { type: "object", properties: { n: { type: "integer", minimum: 1 }, ops: { type: "array", items: { type: "object" } } }, required: ["n", "ops"] }
        }
      },
      required: ["action"]
    }
  },
  {
    name: "work_item_start",
    description: [
      "Starts a work item at the first work step that applies to it. Returns its id, your agent_token for every later work tool, and that work step in full: what to do, the gate, its rules, and what to report.",
      "key: the ticket's key, such as KEE-2132, #12 or owner/repo#12 (or as the project's key_pattern says). Never make a key up: when there is no ticket, create it first, or ask Owner for its key. A key an open work item already has is refused: resume that one.",
      "title: what the work item is, in one line of at most 80 characters, without the key. description: what it is about.",
      "labels: the labels you report at start; a start whose first step cannot be told without one is refused. Argue them in the description. target_stage: the last stage this session works on, as Owner asked; the session stops when it is done.",
      MARKDOWN_FIELDS
    ].join("\n"),
    inputSchema: {
      type: "object",
      properties: {
        key: { type: "string", description: `The ticket's key, e.g. "KEE-2132", "#12" or "owner/repo#12".` },
        title: { type: "string", description: 'What the work item is, in one line, without the key, e.g. "CI runner speed switch".' },
        description: { type: "string", description: `What the work item is about: the problem and the expected result. ${MARKDOWN}` },
        labels: labelsProperty("at start"),
        target_stage: targetStageProperty
      },
      required: ["key", "title", "description"]
    }
  },
  {
    name: "work_item_resume",
    description: "Takes up an open work item in a later session, where it was left: by its key, or by its work item id (exactly one of them). Returns a new agent_token, which voids the earlier one, and the step to do in full. If the step allows an update and the workflow changed since, the work item moves to the latest version first. target_stage: the last stage this session works on, as Owner asked, named in the version the work item is on once resumed: when it moves to the latest version, as workflow_get lists them.",
    inputSchema: {
      type: "object",
      properties: {
        key: { type: "string", description: 'The key of the work item, e.g. "KEE-2132".' },
        work_item_id: { type: "string", description: 'The id of the work item, e.g. "wi_1a2b3c4d".' },
        target_stage: targetStageProperty
      }
    }
  },
  {
    name: "work_item_update",
    description: `Changes the work item's key, title or description: patch gives only what changes. A new key is checked as at start, and must not be another open work item's. why: what made the change. ${MARKDOWN_FIELDS}`,
    inputSchema: {
      type: "object",
      properties: {
        ...tokenProperty,
        patch: {
          type: "object",
          description: "What changes: at least one of key, title and description.",
          properties: {
            key: { type: "string", description: `The ticket's key, e.g. "KEE-2132".` },
            title: { type: "string", description: "What the work item is, in one line, without the key." },
            description: { type: "string", description: `What the work item is about. ${MARKDOWN}` }
          }
        },
        why: { type: "string", description: `What made the change. ${MARKDOWN}` }
      },
      required: ["token", "patch"]
    }
  },
  {
    name: "work_item_skip",
    description: "Skips the work step you are at, when the workflow marks it as skippable and this work item doesn't need it. The step says who decides: you (skipped at once), Drillmaster (judged from your reason and the work traces), or Owner (in Owner's own words, read by Drillmaster). labels: labels you report with it; when they make the step not apply, it is skipped by its condition, skippable or not, and your why is not kept. Returns the decision and the step to do next. " + MARKDOWN_FIELDS,
    inputSchema: {
      type: "object",
      properties: {
        ...tokenProperty,
        step: { type: "string", description: 'The step you are at, e.g. "2.3".' },
        why: { type: "string", description: `Why this work item doesn't need the step. ${MARKDOWN}` },
        labels: labelsProperty("with the skip")
      },
      required: ["token", "step", "why"]
    }
  },
  {
    name: "work_item_report",
    description: [
      "Report to Drillmaster in real time, while you work.",
      "kind: impediment | better_way | decision (+ why; text says what was chosen and by whom) | question (text says what was asked and the answer) | assumption | required | added_step (+ why).",
      'step: the work step it is about, e.g. "1.2"; it defaults to where the work item is. artifacts: files that show what it is about.',
      "added_step is the only report after delivery: a fix Owner asked for and chose to have done right away. text: what you did; why: Owner's correction.",
      MARKDOWN_FIELDS
    ].join("\n"),
    inputSchema: {
      type: "object",
      properties: {
        ...tokenProperty,
        kind: { type: "string", enum: [...REPORT_KINDS] },
        text: { type: "string", description: MARKDOWN },
        step: { type: "string", description: 'The work step, e.g. "1.2".' },
        why: { type: "string", description: MARKDOWN },
        artifacts: artifactsProperty
      },
      required: ["token", "kind", "text"]
    }
  },
  {
    name: "work_item_gate",
    description: 'Hands in the work gate of the current work step (step, e.g. "1.2"), once its work is done. self_check_report holds exactly one {rule, accepted, evidence} per rule the gate checks, and is left out at an Owner gate, which Owner judges; text is what the step requires reporting, and at an Owner gate what Owner should look at; labels reports labels of the work item with the hand-in (when they make this step not apply, it is skipped by its condition and the hand-in is not kept); artifacts are files that show the result. Returns the verdict and the next work step in full. ' + MARKDOWN_FIELDS,
    inputSchema: {
      type: "object",
      properties: {
        ...tokenProperty,
        step: { type: "string", description: 'The work step, e.g. "1.2".' },
        text: { type: "string", description: `What the step requires reporting; at an Owner gate, what Owner should look at. ${MARKDOWN}` },
        self_check_report: selfCheckProperty,
        labels: labelsProperty("at this step"),
        artifacts: artifactsProperty
      },
      required: ["token", "step", "text"]
    }
  },
  {
    name: "work_item_deliver",
    description: `Delivers the work item with your workflow post mortem, once every work gate has passed: the work item is closed. Its summary is your last accepted gate hand-in. post_mortem: short, two or three lines in all: what in the workflow helped (keep), and what got in the way and how to change it (change). In each keep and change entry, ${FEEDBACK_REFS_HELP} ${MARKDOWN_FIELDS}`,
    inputSchema: {
      type: "object",
      properties: {
        ...tokenProperty,
        post_mortem: postMortemProperty("Your workflow post mortem.")
      },
      required: ["token", "post_mortem"]
    }
  },
  {
    name: "work_item_stop",
    description: [
      "Stops work on your work item (issue #54): this session no longer holds it, and it stays open at its step, with any gate or skip that waits on Owner. One session works on one work item at a time, so stop work on one before you start or resume another, when Owner switches you to other work or you are blocked and Owner agrees to park it.",
      "You decide it, as you decide a report: no Owner words are needed. It is not work_item_abandon, which closes the work item and needs Owner's words.",
      "After it, the token takes only work_item_status and work_item_update; any session resumes the work item with work_item_resume, which issues a new token. Owner's words on a waiting Owner gate count only in a session on the work item, so Owner decides it after the work item is resumed.",
      `why: why work stops here and what is left. ${MARKDOWN_FIELDS}`
    ].join(" "),
    inputSchema: {
      type: "object",
      properties: {
        ...tokenProperty,
        why: { type: "string", description: `Why work stops here, and what is left (what is done, what isn't). ${MARKDOWN}` }
      },
      required: ["token", "why"]
    }
  },
  {
    name: "work_item_abandon",
    description: [
      "Abandons a work item Owner said to abandon (issue #44): it ends early, closed, not delivered, at the step it is at. Owner decides it in Owner's own words, which Drillmaster reads; Drillmaster can't dispute an abandon Owner approved, and doesn't weigh your reason. Ask Owner first, naming the work item; Owner's words count since the item's last move, and when said in a session not on the item, only when they show which item they mean.",
      "Name the work item by exactly one of `key` and `work_item_id`, as work_item_resume does: no token, so any session can abandon old work.",
      "why: why the work ends here, as Owner gave it (for work that shipped but was never closed out, say so). post_mortem: as work_item_deliver's, two or three lines about the workflow, including what in it led to the work being abandoned.",
      "An abandoned work item keeps its key, counts in no measure, and can't be resumed. Finished work is delivered (work_item_deliver), not abandoned.",
      `In each keep and change entry, ${FEEDBACK_REFS_HELP} ${MARKDOWN_FIELDS}`
    ].join(" "),
    inputSchema: {
      type: "object",
      properties: {
        key: { type: "string", description: "The work item's key, such as KEE-12." },
        work_item_id: { type: "string", description: "The work item id, wi_..., instead of the key." },
        why: { type: "string", description: `Why the work ends here, as Owner gave it. ${MARKDOWN}` },
        post_mortem: postMortemProperty("Your workflow post mortem on the work item, as at delivery.")
      },
      required: ["why", "post_mortem"]
    }
  },
  {
    name: "work_item_status",
    description: [
      "Where a work item is: its key and title, its work stage, work step and pending work gate, its labels and the labels it waits for, and what waits for Owner. Drillmaster first reads Owner's words on the work item, and decided_in_chat says what they decided.",
      "Name the work item by exactly one of `token`, your agent_token, for your own work item; `key` or `work_item_id`, for any work item of the project (another session's, or one work_item_find listed), without taking it over: the session working on it keeps its token. By key: the open work item with it, else the abandoned one, else the delivered one.",
      'With `step` (e.g. "1.2") or `stage` (e.g. "1"): also the work reports and work traces captured there.'
    ].join(" "),
    inputSchema: {
      type: "object",
      properties: {
        token: { type: "string", description: "Your agent_token from work_item_start or work_item_resume; or `key` / `work_item_id` instead." },
        key: { type: "string", description: 'The key of a work item, e.g. "KEE-12".' },
        work_item_id: { type: "string", description: 'The id of a work item, e.g. "wi_1a2b3c4d", in any state.' },
        stage: { type: "string", description: 'A work stage, e.g. "1".' },
        step: { type: "string", description: 'A work step, e.g. "1.2".' }
      }
    }
  },
  {
    name: "work_item_find",
    description: [
      "Lists the work items of the project and finds them, in any session, without a token. It changes nothing.",
      'Use it to find the work item Owner names by words ("the login one") before work_item_resume, to see whether a ticket already has a work item before work_item_start, to see what is open or waits for Owner, and which work items are at a step.',
      'Every argument narrows the list; within a list, a work item passes when it matches any entry. `text`: words that must each appear, without case, in the key, id, title or description. `keys`: exact keys, in any state unless `states` is given. `states`: left out, the open work items. `at`: where the work item is, by the latest workflow\'s numbers: "2" or a stage\'s exact name for a stage, "2.1" for a step, "0.1" for the built-in step. `waiting`: what it waits for. `labels`: {"<name>": true, false, or null for not reported}. `limit`: at most this many (default 30).',
      'Each row says where the work item is, what it waits for and when it last moved, most recent first; `more` counts the rows past the limit, and `not_shown` the closed work items that match but `states` left out. waiting "owner" is as Drillmaster last knew it: Owner may have answered in chat since, which work_item_status reads. For one work item\'s details, call work_item_status with its key or work_item_id.'
    ].join(" "),
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: 'Words to find, e.g. "login page".' },
        keys: { type: "array", items: { type: "string" }, description: 'Keys, e.g. ["KEE-12", "#118"].' },
        states: { type: "array", items: { type: "string", enum: [...ITEM_STATES] }, description: "The states to list; left out, the open work items (every state with keys)." },
        at: { type: "array", items: { type: "string" }, description: 'Stages and steps, e.g. ["2", "3.1", "Build"].' },
        waiting: { type: "array", items: { type: "string", enum: [...WAITING_FOR] }, description: "What the work items wait for: owner, drillmaster, agent (a review failed: hand the gate in again), labels, deliver, post_mortem, or none (the agent on it is doing its step)." },
        labels: { type: "object", additionalProperties: { type: ["boolean", "null"] }, description: "Labels by name, each true, false, or null for not reported." },
        limit: { type: "integer", minimum: 1, maximum: MAX_LIMIT, description: "At most this many work items; 30 by default." }
      }
    }
  },
  {
    name: "query_logs",
    description: [
      "Queries everything Drillmaster recorded in the project, as records, in any session, without a token. It changes nothing. Use it for history across work items and steps, and to read the evidence behind a retrospective's summary.",
      `Kinds of record: ${RECORD_KINDS.join(", ")}. Groups: ${Object.entries(RECORD_GROUPS).map(([group, kinds]) => `${group} (${kinds.join(", ")})`).join("; ")}. Left out, every kind but ${NAMED_ONLY_KINDS.join(" and ")}, the bulky ones, which come only when named in \`kinds\` (the answer's \`left_out\` counts them).`,
      "Every record starts with {id, at, kind, items, step?, version?, session?}. Every filter narrows; within a list a record passes when it matches any entry. `retro: X` is the time window retrospective X's summary covers, `retro_items: X` the work items it counts (whatever their time). `items` takes keys or work_item_ids, `steps` \"1.2\" or a step's exact name as each record's own version numbered it, `rules` \"<policy> <id>\", `from` (exclusive) and `to` (inclusive) ISO times, `text` words that must each appear. `ids` reads records by id, or by event id (an occurrence's trace ids find their tool_call).",
      `Some filters carry only on some kinds: ${Object.entries(FILTER_KINDS).filter(([name]) => name !== "steps").map(([name, kinds]) => `\`${name}\` (${kinds.join(", ")})`).join(", ")}; \`sum\` (${SUM_KINDS.join(", ")}); \`steps\` on every kind but ${RECORD_KINDS.filter((kind) => !FILTER_KINDS.steps.includes(kind)).join(", ")}; \`count_by\` ${Object.entries(COUNT_BY_KINDS).filter(([name]) => name !== "step").map(([name, kinds]) => `"${name}" (${kinds.join(", ")})`).join(", ")}. With \`kinds\`, they narrow to the asked kinds that carry them, and a query no asked kind carries is refused. Without \`kinds\`, these filters and \`sum\` read exactly the kinds that carry them, the bulky ones too, and so does \`count_by\` alone (but "step"). \`by\` is who decided: ${DECIDERS.join(", ")}. With \`text\`, each record's \`matched_in\` names the fields the words were found in, those shown only with \`full\` too; a word may lie past a field's cut. An empty list or a text of no words is refused.`,
      "Rules: an accepted verdict passed every rule of its step, which `workflow_get({version})` lists; Agent's or Drillmaster's verdict names the rule it cites, and `rules` and `count_by: \"rule\"` find those; an Owner verdict judges the whole step and lists its rules as `step_rules`, so it counts under \"no rule\", and the measures' `rejections_by_rule` leaves Owner's rejections out (they count by step); a hand-in's self check is Agent's own check per rule.",
      "Owner's words are the prompts as recorded, so they also hold text Claude Code put into them (task notifications, messages from other sessions, system reminders). `changed_work_after` means a Write, Edit, MultiEdit or NotebookEdit call followed them. Tokens and costs are recorded from Drillmaster 0.26.0, per step from 0.27.0. Working time counts only activity: a gap of over 30 minutes between a session's events counts zero, unless a call runs through it; Owner's waits count the same. Old judgements of measures after delivery (before 0.24) count in no measure.",
      "Cut when recorded, before any query: a tool call keeps its input's first 2,000 characters (`input_cut`), its output's last 20 lines or 2,000 characters (`output_tail`) or, with a capture, only its captured lines (at most 50 of 300 characters; `capture_found_nothing` names a capture that matched nothing; `output_may_be_shortened` when Claude Code may have shortened what the hook got); Agent's message keeps its first 4,000 characters (`message_cut`).",
      "Elsewhere: work items' start times in work_item_find, and the time spent per step in work_item_status's `steps`.",
      `Views: "records" (default; oldest first, \`newest_first\` turns it), "counts" with \`count_by\` and \`sum\` (no texts), "measures" (a row per delivered work item: every measure's value and its rejections by step and rule; \`sort_by\` a measure; rejections on work not delivered are in the records and counts views).`,
      `Answers are at most ${ANSWER_LIMIT} characters: texts are cut to 500 characters (\`full: true\`: 8000, plus tool input, output, captures and ops, and a workflow version's edits, which are otherwise only \`edit_count\`) and \`cut\` gives their full length; \`limit\` (default 30, at most ${MAX_LIMIT2}) and \`next\`, the cursor of the answer before, page through. Every answer starts with \`total\` and, for records, \`counts_by_kind\`.`,
      "Records show each artifact's name, type and size. `artifact: {item, name}`, alone, reads one artifact's content whole, when the project allows it: `\"read_artifacts\": true` in its committed `.drillmaster`, which Owner decides."
    ].join("\n"),
    inputSchema: {
      type: "object",
      properties: {
        kinds: { type: "array", items: { type: "string" }, description: 'Record kinds or groups, e.g. ["gate_verdict", "skip"].' },
        ids: { type: "array", items: { type: "string" }, description: "Record ids or event ids." },
        items: { type: "array", items: { type: "string" }, description: "Work items by key or work_item_id." },
        item_less: { type: "boolean", description: "Only records of no work item." },
        steps: { type: "array", items: { type: "string" }, description: `Steps, e.g. ["1.2"] or a step's exact name.` },
        rules: { type: "array", items: { type: "string" }, description: 'Rules, e.g. ["pr 1.1"].' },
        versions: { type: "array", items: { type: "string" }, description: 'Workflow versions, e.g. ["2.1.0"].' },
        sessions: { type: "array", items: { type: "string" }, description: "Claude Code session ids." },
        retro: { type: "string", description: "A retrospective's id, retro_...: the time window its summary covers." },
        retro_items: { type: "string", description: "A retrospective's id, retro_...: the work items its summary counts." },
        roles: { type: "array", items: { type: "string", enum: [...OWNER_WORD_ROLES] }, description: "Roles of Owner's words." },
        after_delivery: { type: "boolean", description: "Owner's words said after the work item was delivered, or before." },
        from: { type: "string", description: "After this ISO time." },
        to: { type: "string", description: "Up to and with this ISO time." },
        text: { type: "string", description: "Words that must each appear in the record's texts." },
        accepted: { type: "boolean", description: "Verdicts, skips and label checks: accepted or not." },
        failed: { type: "boolean", description: "Tool calls and reviewer calls: failed or not." },
        report_kinds: { type: "array", items: { type: "string", enum: [...REPORT_KINDS] }, description: "Kinds of work report." },
        tools: { type: "array", items: { type: "string" }, description: 'Tools of tool calls and complaints, e.g. ["Bash"].' },
        by: { type: "array", items: { type: "string", enum: [...DECIDERS] }, description: 'Who decided a verdict, a skip or an input, e.g. ["owner"].' },
        view: { type: "string", enum: ["records", "counts", "measures"], description: "records (default), counts or measures." },
        count_by: { type: "string", enum: [...COUNT_BY], description: "For view counts: what to count by." },
        sum: { type: "string", enum: ["tokens", "cost"], description: "For view counts: the sum per row, of tokens and reviewer_call records." },
        sort_by: { type: "string", description: "For view measures: a measure, most first; delivered_at by default." },
        newest_first: { type: "boolean", description: "Newest first." },
        limit: { type: "integer", minimum: 1, maximum: MAX_LIMIT2, description: "Records or rows per page; 30 by default." },
        next: { type: "string", description: "The cursor of the answer before, with the same filters." },
        full: { type: "boolean", description: "Texts up to 8000 characters, and tool output and ops." },
        artifact: {
          type: "object",
          properties: { item: { type: "string", description: "The work item, by key or work_item_id." }, name: { type: "string", description: "The artifact's name." } },
          required: ["item", "name"],
          description: "Reads one artifact's content, alone, when the project allows it."
        }
      }
    }
  }
];
var TOOL_NAMES = TOOLS.map((tool) => tool.name);
function saidBeforeHandIn(events, question, ownerWords) {
  if (question.kind !== "owner_gate" && question.kind !== "step_skip") return false;
  const type = question.kind === "owner_gate" ? "gate_submitted" : "step_skip_requested";
  const handedIn = events.findLastIndex((event) => event.type === type && event.work_item_id === question.work_item_id && event.stage === question.stage && event.step === question.step);
  return events.findIndex((event) => event.id === ownerWords) < handedIn;
}
var waitingForOwner = (state, questions) => questions.map((waiting) => {
  const why = state.ownerWordsUndecided[wordsKeyOf(waiting)];
  return { header: waiting.header, question: waiting.question, decides_on: waiting.decides_on, ...why ? { still_waiting_because: why } : {} };
});
function withLatePinNotice(output, notice) {
  return {
    ...output,
    systemMessage: [output?.systemMessage, notice].filter(Boolean).join("\n\n"),
    hookSpecificOutput: { ...output?.hookSpecificOutput, hookEventName: "UserPromptSubmit", additionalContext: [output?.hookSpecificOutput?.additionalContext, `${notice} Tell Owner.`].filter(Boolean).join("\n") }
  };
}
var PIN_READ_AT_SESSION_START_MS = 5e3;
var MAX_SESSIONS_MISSING_PIN_NOTICE = 50;
var Drillmaster = class {
  constructor(ports, options = {}) {
    this.options = options;
    this.ports = ports;
    this.now = strictlyIncreasing(() => this.ports.clock.now());
  }
  options;
  lockByProject = /* @__PURE__ */ new Map();
  knownVersionsByProject = /* @__PURE__ */ new Map();
  publishChainByProject = /* @__PURE__ */ new Map();
  repositoryProblemByProject = /* @__PURE__ */ new Map();
  /** The pin of each project's Drillmaster repository, as last read; null when it has none. */
  pinByProject = /* @__PURE__ */ new Map();
  /** The pin as last read or moved here. An import clears `pinByProject`, to have it read again, but not this. */
  lastReadPinByProject = /* @__PURE__ */ new Map();
  /**
   * By project, the sessions whose start had no answer from the pin's read in time, each with
   * whether that read has finished: once it has, the session's next prompt tells the pin's notice.
   */
  missedPinNoticeByProject = /* @__PURE__ */ new Map();
  /** By project: the events the buffer keeps that this writer can't push (issue #68). */
  keptOnMachineByProject = /* @__PURE__ */ new Map();
  /** What the last import from the repository couldn't do; kept apart, so a publish doesn't clear it. */
  importProblemByProject = /* @__PURE__ */ new Map();
  projectDirsSeen = /* @__PURE__ */ new Set();
  backgroundWork = /* @__PURE__ */ new Set();
  /** By project folder: the work items whose measures a background job judges right now (issue #66). */
  measuresInFlight = /* @__PURE__ */ new Map();
  /** The Drillmaster tool call running, with the Claude Code session found for it (issue #54); none outside a call. */
  callContext = new AsyncLocalStorage();
  ports;
  /** Each project's events and state, kept in memory (issue #59). */
  logs = /* @__PURE__ */ new Map();
  /** Where each project seen is kept, by key: what tells its log where the repository is (issue #68). */
  placeByKey = /* @__PURE__ */ new Map();
  /** Times never repeat, so events of one call keep their order wherever they are kept (issue #68). */
  now;
  /** The project's in-memory log: every read of its events and state, and every append, goes through it. */
  logOf(projectId) {
    let log = this.logs.get(projectId);
    if (!log) {
      const project2 = this.placeByKey.get(projectId);
      const source = project2 ? this.sourceOf(project2) : this.options.repositories ? this.sourceOfKey(projectId) : void 0;
      log = new ProjectLog(this.ports.store, projectId, this.options.checkLog ?? process.env.DRILLMASTER_CHECK_LOG === "1", source);
      this.logs.set(projectId, log);
    }
    return log;
  }
  /** The file that keeps where a project's repository is, for a server that only knows its key (issue #68). */
  placeFile(projectId) {
    return path2.join(this.options.repositories.projectsRoot, projectId, "place.json");
  }
  /** The project of a key, as a call of it told, or as the place file kept it; undefined for one kept only here. */
  async placeOfKey(projectId) {
    const known = this.placeByKey.get(projectId);
    if (known) return known;
    const text = await readFile(this.placeFile(projectId), "utf8").catch(() => void 0);
    if (!text) return void 0;
    const project2 = { key: projectId, repository: JSON.parse(text) };
    this.placeByKey.set(projectId, project2);
    return project2;
  }
  /** The source of a project known by its key alone: a project with no place kept has only its buffer. */
  sourceOfKey(projectId) {
    const writer = this.options.repositories.writer;
    return {
      writer,
      read: async (options) => {
        const project2 = await this.placeOfKey(projectId);
        const source = project2 && this.sourceOf(project2);
        if (!source && !existsSync(path2.join(this.options.repositories.projectsRoot, projectId, "repository.git"))) return { events: [], waitingFor: [], ownWaitingFor: [] };
        if (!source) throw new Error("this server doesn't know where the project's Drillmaster repository is yet: a Drillmaster tool call or hook of the project tells it");
        return source.read(options);
      }
    };
  }
  /**
   * The repository a project's log reads besides its buffer (issue #68): the clone, as it is. Once
   * a load succeeded, versions are known afresh, pages are told, and what the buffer holds is pushed.
   */
  sourceOf(project2) {
    const publisher = this.publisherFor(project2);
    if (!publisher) return void 0;
    return {
      writer: this.options.repositories.writer,
      read: async ({ clone }) => {
        if (clone) await publisher.ensureClone();
        const read = await publisher.localEvents();
        const placeFile = this.placeFile(project2.key);
        if (!await readFile(placeFile).then(() => true, () => false)) await writeFile(placeFile, JSON.stringify(project2.repository) + "\n");
        if (read.waitingFor.length) {
          this.importProblemByProject.set(project2.key, `main doesn't have ${read.waitingFor.join(", ")} yet, so Drillmaster holds back the events of each machine from its first workflow change that names one`);
        }
        queueMicrotask(() => this.afterLoad(project2));
        return read;
      }
    };
  }
  /** After a load: once it is in, versions are worked out again, pages told, and the buffer pushed. */
  afterLoad(project2) {
    this.runInBackground(async () => {
      const log = this.logOf(project2.key);
      await log.events();
      if (!log.loaded) return;
      this.knownVersionsByProject.delete(project2.key);
      this.tellStored(project2.key);
      if ((await log.bufferEvents()).length || (await this.ports.artifacts.list(project2.key)).length) this.publishInBackground(project2);
    });
  }
  projectKeyOf(projectDir) {
    return this.resolve(projectDir)?.key;
  }
  /** The project a work folder belongs to, kept by key so its log knows its repository. */
  resolve(projectDir) {
    const project2 = this.ports.projects.resolve(projectDir);
    if (project2) this.placeByKey.set(project2.key, project2);
    return project2;
  }
  projectOf(projectDir) {
    const project2 = this.resolve(projectDir);
    if (!project2) throw new UserError(NOT_A_PROJECT, 404);
    return project2;
  }
  withProjectLock(projectDir, criticalSection) {
    return this.withLockOn(this.projectOf(projectDir), criticalSection);
  }
  withLockOn(project2, criticalSection) {
    const previousRun = this.lockByProject.get(project2.key) ?? Promise.resolve();
    const thisRun = previousRun.then(() => criticalSection(project2.key, project2));
    this.lockByProject.set(project2.key, thisRun.catch(() => {
    }));
    return thisRun;
  }
  /** The versions events of a project are made under, kept as events are appended. */
  async versionsOf(projectId) {
    let known = this.knownVersionsByProject.get(projectId);
    if (!known) {
      const state = foldState(await this.logOf(projectId).events());
      known = { workflow: state.workflow?.version, items: new Map(Object.values(state.workItems).map((item) => [item.work_item_id, item.workflow_version])) };
      this.knownVersionsByProject.set(projectId, known);
    }
    return known;
  }
  storedListeners = /* @__PURE__ */ new Set();
  /** Calls `listener` with the project's key each time an event of it is stored or imported. Returns how to stop. */
  onStored(listener) {
    this.storedListeners.add(listener);
    return () => void this.storedListeners.delete(listener);
  }
  tellStored(projectKey2) {
    for (const listener of this.storedListeners) listener(projectKey2);
  }
  /**
   * Stores an event. `id`: one allocated before, such as for the artifacts saved under it. `publish`
   * false: the caller publishes once the whole call is stored, as a start does.
   */
  async appendEvent(project2, newEvent, options = {}) {
    const known = await this.versionsOf(project2.key);
    const workItemId = "work_item_id" in newEvent && typeof newEvent.work_item_id === "string" ? newEvent.work_item_id : void 0;
    const madeUnder = (workItemId ? known.items.get(workItemId) : void 0) ?? known.workflow;
    const storedEvent = {
      id: options.id ?? this.ports.ids.next("ev"),
      at: this.now(),
      ...madeUnder ? { workflow_version: madeUnder } : {},
      drillmaster_version: VERSION,
      ...this.options.repositories ? { writer: this.options.repositories.writer } : {},
      ...this.sessionOfCall() ? { session_id: this.sessionOfCall() } : {},
      ...newEvent
    };
    try {
      await this.logOf(project2.key).append(storedEvent);
    } catch (error) {
      if (error instanceof LogNotLoaded) throw new UserError(error.message, 503);
      throw error;
    }
    if (options.publish !== false && isPublishMoment(storedEvent)) this.publishInBackground(project2);
    if (storedEvent.type === "project_initialized" || storedEvent.type === "workflow_changed") known.workflow = toSemver(storedEvent.workflow.version);
    if (storedEvent.type === "work_item_started") known.items.set(storedEvent.work_item_id, toSemver(storedEvent.workflow_version));
    if (storedEvent.type === "work_item_updated") known.items.set(storedEvent.work_item_id, storedEvent.to_version);
    this.tellStored(project2.key);
    return storedEvent;
  }
  /** The project's Drillmaster repository, when the project has one and this server writes to repositories. */
  publisherFor(project2) {
    if (!project2.repository || !this.options.repositories) return void 0;
    return RepositoryPublisher.forProject(this.options.repositories.projectsRoot, project2.key, project2.repository, this.options.repositories.writer);
  }
  /** One change to the repository at a time per project: publishes, workflow pushes and pins. */
  inRepositoryChain(project2, change) {
    const previous = this.publishChainByProject.get(project2.key) ?? Promise.resolve();
    const thisChange = previous.then(change);
    this.publishChainByProject.set(
      project2.key,
      thisChange.then(
        () => {
        },
        () => {
        }
      )
    );
    return thisChange;
  }
  keepPin(projectKey2, pin) {
    this.pinByProject.set(projectKey2, pin);
    this.lastReadPinByProject.set(projectKey2, pin);
  }
  /**
   * Why this server writes nothing to the project's Drillmaster repository now: a pin behind this
   * build (older builds can't read what it writes, and the pin invites them), newer than it, or not
   * known. Undefined when it may write. Read on first use and again after each sync.
   */
  async repositoryHoldOf(project2, publisher) {
    if (!this.pinByProject.has(project2.key)) {
      try {
        this.keepPin(project2.key, await publisher.readPin() ?? null);
      } catch (error) {
        return { reason: `its pin could not be read (${error instanceof Error ? error.message : String(error)})`, problem: true };
      }
    }
    const pin = this.pinByProject.get(project2.key);
    const reason = pin ? heldBecause(pin) : void 0;
    return reason ? { reason, problem: false } : void 0;
  }
  /**
   * What session start tells Owner about the project's pin, when it holds this server's writes. The
   * pin is read afresh, and the read (a fetch) gets a moment. The last known pin stands until a read
   * has finished, so a slow read still tells one known before; a session that gets no answer in time
   * is told at its next prompt once the read is done (`missedPinNoticeOf`).
   */
  async pinNoticeOf(project2, sessionId) {
    const publisher = this.publisherFor(project2);
    if (!publisher) return void 0;
    const state = { readDone: false };
    const read = this.runInBackground(
      () => this.inRepositoryChain(project2, async () => {
        try {
          this.keepPin(project2.key, await publisher.readPin() ?? null);
        } catch {
          this.pinByProject.delete(project2.key);
          this.lastReadPinByProject.delete(project2.key);
        }
      }).finally(() => {
        state.readDone = true;
        const pin2 = this.lastReadPinByProject.get(project2.key);
        if (!(pin2 && heldBecause(pin2))) this.forgetFinishedMissedPinNotices(project2.key);
      })
    );
    await Promise.race([read, new Promise((resolve) => setTimeout(resolve, this.options.pinReadAtSessionStartMs ?? PIN_READ_AT_SESSION_START_MS).unref())]);
    const pin = this.pinByProject.get(project2.key);
    const notice = pin && heldBecause(pin) ? pinNotice(pin) : void 0;
    if (!state.readDone && !notice && sessionId) {
      const missed = this.missedPinNoticeByProject.get(project2.key) ?? /* @__PURE__ */ new Map();
      missed.set(sessionId, state);
      for (const oldest of missed.keys()) if (missed.size > MAX_SESSIONS_MISSING_PIN_NOTICE) missed.delete(oldest);
      this.missedPinNoticeByProject.set(project2.key, missed);
    }
    return notice;
  }
  /** Forgets the sessions whose pin read has finished, once the pin no longer holds writes. */
  forgetFinishedMissedPinNotices(projectKey2) {
    const missed = this.missedPinNoticeByProject.get(projectKey2);
    if (!missed) return;
    for (const [sessionId, state] of missed) if (state.readDone) missed.delete(sessionId);
    if (missed.size === 0) this.missedPinNoticeByProject.delete(projectKey2);
  }
  /** The pin's notice a session's start missed, once, at its first prompt after the read finished. */
  missedPinNoticeOf(project2, sessionId) {
    const missed = sessionId === void 0 ? void 0 : this.missedPinNoticeByProject.get(project2.key);
    const state = missed?.get(sessionId);
    if (!state?.readDone) return void 0;
    missed.delete(sessionId);
    if (missed.size === 0) this.missedPinNoticeByProject.delete(project2.key);
    const pin = this.lastReadPinByProject.get(project2.key);
    return pin && heldBecause(pin) ? pinNotice(pin) : void 0;
  }
  /** A failure is kept to tell Agent, and the next publish retries it; a pin that holds writes skips it quietly. */
  publishInBackground(project2) {
    const publisher = this.publisherFor(project2);
    if (!publisher) return;
    this.runInBackground(
      () => this.inRepositoryChain(project2, async () => {
        const hold = await this.repositoryHoldOf(project2, publisher);
        if (hold) {
          if (hold.problem) this.repositoryProblemByProject.set(project2.key, hold.reason);
          return;
        }
        const log = this.logOf(project2.key);
        const events = await log.events();
        if (!log.loaded) return;
        try {
          await publisher.publish(events, (workItemId, name) => this.artifactBytes(project2, publisher, workItemId, name));
          this.repositoryProblemByProject.delete(project2.key);
        } catch (error) {
          this.repositoryProblemByProject.set(project2.key, error instanceof Error ? error.message : String(error));
          return;
        }
        await this.trimPushed(project2, publisher).catch((error) => {
          this.repositoryProblemByProject.set(project2.key, `taking pushed events off this machine failed: ${error instanceof Error ? error.message : String(error)}`);
        });
      })
    );
  }
  /** An artifact's bytes: the file kept on this machine, or else the clone's (issue #68). */
  async artifactBytes(project2, publisher, workItemId, name) {
    if (!isArtifactName(name) || !isArtifactName(workItemId)) return void 0;
    const local = await this.ports.artifacts.read(project2.key, workItemId, name).catch(() => void 0);
    if (local || !publisher) return local;
    return publisher.readArtifact(workItemId, name).catch(() => void 0);
  }
  /** The file that marks a project whose buffer was trimmed once (issue #68), and what that changed, until a brief says it. */
  bufferedMarker(project2) {
    return path2.join(this.options.repositories.projectsRoot, project2.key, "buffered.json");
  }
  /**
   * After a publish, takes off this machine what the remote has (issue #68): the buffer's events
   * found in their files on the fetched remote, and the artifacts whose blob it has. Only while
   * this server may write, after a fetch that saw a pin of at least this version. Artifacts go in a
   * task of their own, under the project lock, which nothing in the repository chain takes.
   */
  async trimPushed(project2, publisher) {
    if (this.options.mayTrim && !this.options.mayTrim()) return;
    const log = this.logOf(project2.key);
    if (!log.loaded) return;
    const buffer = await log.bufferEvents();
    const localArtifacts = await this.ports.artifacts.list(project2.key);
    if (buffer.length === 0 && localArtifacts.length === 0) return;
    const remote = await publisher.checkRemote(buffer, localArtifacts);
    if (!remote.pin || compareVersions(remote.pin, VERSION) < 0) return;
    if (this.options.mayTrim && !this.options.mayTrim()) return;
    if (remote.ids.size) {
      await this.noteFirstTrim(project2, log, buffer);
      await log.trim(remote.ids);
    }
    const state = await log.state();
    const writer = this.options.repositories.writer;
    const stuck = buffer.filter((event) => {
      if (remote.ids.has(event.id)) return false;
      if (event.writer !== void 0 && event.writer !== writer) return true;
      const workItemId = "work_item_id" in event && typeof event.work_item_id === "string" ? event.work_item_id : void 0;
      return workItemId !== void 0 && !state.workItems[workItemId];
    });
    if (stuck.length) this.keptOnMachineByProject.set(project2.key, stuck.length);
    else this.keptOnMachineByProject.delete(project2.key);
    const pushed = localArtifacts.filter(({ workItemId, name }) => (remote.artifactBlobs.get(`${workItemId}/${name}`)?.size ?? 0) > 0);
    if (pushed.length === 0) return;
    this.runInBackground(
      () => this.withLockOn(project2, async () => {
        for (const { workItemId, name } of pushed) {
          const bytes = await this.ports.artifacts.read(project2.key, workItemId, name);
          if (bytes && remote.artifactBlobs.get(`${workItemId}/${name}`).has(gitBlobId(bytes))) await this.ports.artifacts.remove(project2.key, workItemId, name);
        }
      })
    );
  }
  /**
   * Before a project's first trim (issue #68): an old log loses its own order of events stored in
   * the same millisecond, which Drillmaster now orders by where they sit in the repository. If that
   * changed the folded state, the trim goes on (Owner's choice), and the next brief says what
   * changed, once. A marker file says the first trim is done.
   */
  async noteFirstTrim(project2, log, buffer) {
    const marker = this.bufferedMarker(project2);
    if (await readFile(marker, "utf8").then(() => true, () => false)) return;
    const inBuffer = new Set(buffer.map((event) => event.id));
    const memory = (await log.events()).filter((event) => inBuffer.has(event.id));
    const byId = new Map(memory.map((event) => [event.id, event]));
    const inFileOrder = buffer.map((event) => byId.get(event.id)).filter((event) => event !== void 0);
    const changed = memory.length === inFileOrder.length ? stateDifference(foldState(inFileOrder), foldState(memory)) : void 0;
    await writeFile(marker, JSON.stringify({ since: VERSION, ...changed ? { changed: changed.split(":")[0] } : {} }) + "\n");
  }
  /** The notes about this machine's buffer a brief gives Owner (issue #68); a note of the first trim is given once. */
  async storeNotesOf(project2) {
    const notes = [];
    const log = this.logOf(project2.key);
    if (!log.loaded && log.loadProblem) notes.push(log.notLoadedMessage());
    const kept = this.keptOnMachineByProject.get(project2.key);
    if (kept) notes.push(`${kept} event${kept === 1 ? "" : "s"} that the Drillmaster repository doesn't have ${kept === 1 ? "is" : "are"} kept on this machine: events of other machines no longer in their files, or of work items this machine doesn't know yet.`);
    if (this.options.repositories && this.publisherFor(project2)) {
      const marker = this.bufferedMarker(project2);
      const text = await readFile(marker, "utf8").catch(() => void 0);
      const changed = text ? JSON.parse(text).changed : void 0;
      if (changed) {
        notes.push(`Drillmaster ${VERSION} keeps this project's events in the Drillmaster repository only, and orders events stored in the same millisecond by where they sit there. On this machine that changed ${changed.replace(/^state\.workItems\./, "work item ").replace(/^state\./, "the project's ")} from what the old local log gave.`);
        await writeFile(marker, JSON.stringify({ since: VERSION }) + "\n");
      }
    }
    return notes;
  }
  /**
   * Moves the project's pin to this build's version, on Owner's own words: Owner's latest message
   * is the upgrade command, as typed (Agent calling the skill by itself is no message of Owner's).
   * Never back. What the hold kept is published at once, and this server serves on.
   */
  async movePin(projectDir) {
    const project2 = this.projectOf(projectDir);
    const publisher = this.publisherFor(project2);
    if (!publisher) throw new UserError("This project has no Drillmaster repository to pin a version in.", 409);
    const log = this.logOf(project2.key);
    const events = await log.events();
    if (!log.loaded) throw new UserError(`${log.notLoadedMessage()} Nothing moved.`, 503);
    const latest = events.findLast((event) => event.type === "work_trace" && event.hook === "UserPromptSubmit");
    const words2 = latest?.type === "work_trace" ? wordsOfTrace(latest) : void 0;
    if (!words2 || !isUpgradeCommand(words2)) {
      const said = words2 ? `; Owner's latest message is "${words2.length > 80 ? `${words2.slice(0, 80)}...` : words2}"` : "";
      throw new UserError(`Drillmaster moves the pin only when Owner's latest message is the command ${UPGRADE_SKILL}${said}. Nothing moved. Ask Owner to type it (again, if Owner just did: a message can be missed).`, 403);
    }
    return this.inRepositoryChain(project2, async () => {
      const from = await publisher.checkPin(VERSION).catch((error) => {
        if (error instanceof RepositoryConflict) throw new UserError(`${error.message} Nothing moved. Update the plugin as the Drillmaster README says ("Upgrading").`, 409);
        throw new UserError(`${error instanceof Error ? error.message : String(error)} Nothing moved.`, 503);
      }) ?? null;
      if (from !== VERSION) await publisher.pushPin(VERSION);
      this.keepPin(project2.key, VERSION);
      let published = true;
      try {
        await publisher.publish(await this.logOf(project2.key).events(), (workItemId, name) => this.artifactBytes(project2, publisher, workItemId, name));
        this.repositoryProblemByProject.delete(project2.key);
      } catch (error) {
        published = false;
        this.repositoryProblemByProject.set(project2.key, error instanceof Error ? error.message : String(error));
      }
      if (published) {
        await this.trimPushed(project2, publisher).catch((error) => {
          this.repositoryProblemByProject.set(project2.key, `taking pushed events off this machine failed: ${error instanceof Error ? error.message : String(error)}`);
        });
      }
      return { from, to: VERSION, moved: from !== VERSION, published };
    });
  }
  /** Fetches what other machines pushed, for every project this server has seen, every `intervalMs`. */
  syncRepositoriesEvery(intervalMs, onTick) {
    const timer = setInterval(() => {
      onTick?.();
      for (const projectDir of this.projectDirsSeen) {
        this.runInBackground(async () => {
          const project2 = this.resolve(projectDir);
          if (project2) await this.logOf(project2.key).retryLoad({ clone: false });
          await this.importFromRepository(projectDir);
        });
      }
    }, intervalMs);
    timer.unref();
    return () => clearInterval(timer);
  }
  async importFromRepository(projectDir) {
    const project2 = this.resolve(projectDir);
    const publisher = project2 && this.publisherFor(project2);
    if (!project2 || !publisher) return;
    let imported;
    try {
      imported = await publisher.importKeyedEvents();
      this.pinByProject.delete(project2.key);
      if (publisher.waitingFor.length) {
        this.importProblemByProject.set(project2.key, `main doesn't have ${publisher.waitingFor.join(", ")} yet, so the import holds back each machine's events from its first workflow change that names one`);
      } else this.importProblemByProject.delete(project2.key);
    } catch (error) {
      this.importProblemByProject.set(project2.key, error instanceof Error ? error.message : String(error));
      return;
    }
    await this.withProjectLock(projectDir, async (projectId, project3) => {
      const unseen = await this.logOf(projectId).importEvents(imported);
      if (unseen.length) {
        this.knownVersionsByProject.delete(projectId);
        this.tellStored(projectId);
      }
    });
  }
  repositoryProblemOf(projectId) {
    const problems = [this.repositoryProblemByProject.get(projectId), this.importProblemByProject.get(projectId)].filter((problem) => problem !== void 0);
    return problems.length ? [...new Set(problems)].join("; ") : void 0;
  }
  /**
   * One call of Drillmaster's reviewer, and the tokens it used recorded as reviewer_used in its own
   * turn of the lock, right after it settles and before its answer is read, whatever comes of it
   * (issue #69). Never call it inside the project's lock. `step_guid`: the step the call judges, null
   * for a call of no step (round 31); written out either way.
   */
  async review(project2, request, booking) {
    let result;
    let failure;
    try {
      result = await this.ports.reviewer.review(request);
    } catch (error) {
      failure = error;
    }
    const known = failure instanceof ReviewerFailure ? failure : void 0;
    const usage = result ? result.usage ?? [] : known?.usage ?? [];
    const unknownAttempts = result ? (result.unknownAttempts ?? 0) + (result.usage ? 0 : 1) : known?.unknownAttempts ?? 1;
    await this.withLockOn(project2, () => this.appendEvent(project2, { type: "reviewer_used", kind: request.kind, ...booking, usage, unknown_attempts: unknownAttempts, failed: !result }));
    if (!result) throw failure;
    return result;
  }
  /** Runs `task` in the background, outside any tool call, so what it stores names no session (issue #54). */
  runInBackground(task) {
    const tracked = this.callContext.exit(task).catch((error) => console.error("Drillmaster background work failed:", error));
    this.backgroundWork.add(tracked);
    void tracked.finally(() => this.backgroundWork.delete(tracked));
    return tracked;
  }
  /** The session of the Drillmaster tool call running, when one was found for it. */
  sessionOfCall() {
    return this.callContext.getStore()?.sessionId;
  }
  async idle() {
    while (this.backgroundWork.size > 0) await Promise.all([...this.backgroundWork]);
  }
  async events(projectDir) {
    return this.logOf(this.projectOf(projectDir).key).events();
  }
  async state(projectDir) {
    return this.logOf(this.projectOf(projectDir).key).state();
  }
  /** A page or view of the project's log, made again only once the log changed. */
  pageOf(projectId, key, make) {
    return this.logOf(projectId).page(key, (snapshot) => make(snapshot.events));
  }
  async projectView(projectId) {
    const view = await this.pageOf(projectId, "project", (events) => projectView(projectId, events));
    if (!view) throw new UserError(`No project ${projectId}`, 404);
    return view;
  }
  async workItemView(projectId, workItemId) {
    const view = await this.pageOf(projectId, `item-view ${workItemId}`, (events) => workItemView(events, workItemId));
    if (!view) throw new UserError(`No work item ${workItemId} in project ${projectId}`, 404);
    return view;
  }
  async workflowPage(projectId, at) {
    const page = await this.pageOf(projectId, `workflow ${at ?? ""}`, (events) => workflowPageView(events, at));
    if (!page) throw new UserError(`No project ${projectId}`, 404);
    return page;
  }
  async workItemPage(projectId, workItemId, at) {
    const page = await this.pageOf(projectId, `item ${workItemId} ${at ?? ""}`, (events) => workItemPageView(events, workItemId, at));
    if (!page) throw new UserError(`No work item ${workItemId} in project ${projectId}`, 404);
    return page;
  }
  async drillmasterPage(projectId, at) {
    return this.pageOf(projectId, `drillmaster ${at ?? ""}`, (events) => drillmasterPageView(events, TOOL_NAMES, at));
  }
  async changesPage(projectId, at) {
    return this.pageOf(projectId, `changes ${at ?? ""}`, (events) => changesView(events, at));
  }
  async workItemsList(projectId, at) {
    return this.pageOf(projectId, `list ${at ?? ""}`, (events) => workItemsListView(events, at));
  }
  async componentHistory(projectId, guid) {
    const history = await this.pageOf(projectId, `history ${guid}`, (events) => componentHistory(events, guid));
    if (!history) throw new UserError(`No workflow component ${guid} in project ${projectId}`, 404);
    return history;
  }
  async artifact(projectId, workItemId, name) {
    const item = (await this.logOf(projectId).state()).workItems[workItemId];
    const recorded = item?.artifacts.find((artifact) => artifact.name === name);
    const project2 = await this.placeOfKey(projectId).catch(() => void 0);
    const bytes = recorded ? project2 ? await this.artifactBytes(project2, this.publisherFor(project2), workItemId, name) : await this.ports.artifacts.read(projectId, workItemId, name) : void 0;
    if (!recorded || !bytes) throw new UserError(`No artifact ${name} on work item ${workItemId}`, 404);
    return { mediaType: recorded.media_type, bytes };
  }
  /**
   * Sets a work folder up as a Drillmaster project: the pin and workflow 0.0.0 are pushed to the
   * Drillmaster repository first, then `.drillmaster` names it in the work folder.
   */
  async init(projectDir, objective, repository, definedMeasures = []) {
    const parsedWorkflow = parseWorkflowZero(objective, definedMeasures);
    if (!parsedWorkflow.success) {
      throw new UserError(`Invalid objective: ${external_exports.prettifyError(parsedWorkflow.error)}`);
    }
    const workflow = parsedWorkflow.data;
    const existing = this.resolve(projectDir);
    const place = { url: repository.url, folder: repository.folder ?? existing?.repository?.folder ?? defaultFolderOf(projectDir) };
    if (existing?.repository && (existing.repository.url !== place.url || existing.repository.folder !== place.folder)) {
      throw new UserError(`This folder belongs to the project in ${existing.repository.url} (folder ${existing.repository.folder}), as its .drillmaster says. Setup doesn't move it to another one.`, 409);
    }
    if (existing) {
      const log = this.logOf(existing.key);
      await log.events();
      if (!log.loaded) throw new UserError(log.notLoadedMessage(), 503);
    }
    if (existing && foldState(await this.logOf(existing.key).events()).initialized) {
      throw new UserError("This project already has a workflow. It changes only through a staged change Owner approves: /drillmaster:stage-workflow-change, then /drillmaster:commit-workflow-changes.", 409);
    }
    const linkProblem = this.ports.projects.linkProblem(projectDir);
    if (linkProblem) throw new UserError(linkProblem, 409);
    const candidate = { key: projectKey(place), repository: place };
    const publisher = this.publisherFor(candidate);
    if (publisher) {
      await publisher.setUp(workflow, VERSION).catch((error) => {
        if (error instanceof RepositoryConflict) throw new UserError(error.message, 409);
        throw new UserError(`The Drillmaster repository ${place.url} does not take a push from Drillmaster: ${error instanceof Error ? error.message : String(error)}`);
      });
    }
    if (publisher) this.keepPin(candidate.key, VERSION);
    const project2 = await this.ports.projects.link(projectDir, place);
    await this.withProjectLock(projectDir, () => this.appendEvent(project2, { type: "project_initialized", dir: path2.resolve(projectDir), workflow }));
    return { workflow, project: project2 };
  }
  async hook(projectDir, hookEvent, payload) {
    if (!HOOK_EVENTS.includes(hookEvent)) throw new UserError(`Unknown hook event: ${hookEvent}`, 404);
    if (typeof payload !== "object" || payload === null) throw new UserError("The hook payload must be a JSON object");
    const resolved = this.resolve(projectDir);
    if (!resolved) return { stored: 0, output: void 0 };
    const sessionId = payload.session_id;
    const notice = hookEvent === "SessionStart" ? await this.pinNoticeOf(resolved, typeof sessionId === "string" ? sessionId : void 0) : void 0;
    const lateNotice = hookEvent === "UserPromptSubmit" && typeof sessionId === "string" ? this.missedPinNoticeOf(resolved, sessionId) : void 0;
    const log = this.logOf(resolved.key);
    await log.events();
    if (hookEvent === "SessionStart" && !log.loaded) await log.retryLoad({ clone: true });
    if (!log.loaded) {
      this.projectDirsSeen.add(projectDir);
      if (hookEvent !== "SessionStart") return { stored: 0, output: void 0 };
      const message = [log.notLoadedMessage(), ...notice ? [notice] : []].join(" ");
      return { stored: 0, output: { systemMessage: message, hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: `${message} Tell Owner.` } } };
    }
    const storeNotes = hookEvent === "SessionStart" ? await this.storeNotesOf(resolved) : [];
    const answer = await this.withProjectLock(projectDir, async (projectId, project2) => {
      const events = await this.logOf(projectId).events();
      const state = foldState(events);
      const context = hookEvent === "SessionStart" ? { retrospectiveDue: retrospectiveDue(state, events), repositoryProblem: this.repositoryProblemOf(projectId), pinNotice: notice, storeNotes } : {};
      if (hookEvent === "SessionStart") this.runInBackground(() => this.importFromRepository(projectDir));
      this.projectDirsSeen.add(projectDir);
      const outcome = handleHook(state, hookEvent, payload, this.options.recordRawHookPayloads ?? false, context);
      for (const event of outcome.events) await this.appendEvent(project2, event);
      const output = notice && !outcome.output ? { systemMessage: notice, hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: `${notice} Tell Owner.` } } : outcome.output;
      return { stored: outcome.events.length, output: lateNotice ? withLatePinNotice(output, lateNotice) : output };
    });
    if (typeof sessionId === "string" && TRANSCRIPT_READ_HOOKS.has(hookEvent)) this.runInBackground(async () => this.readTranscriptsOf(resolved, sessionId));
    if (hookEvent === "SessionStart") this.runInBackground(async () => this.sweepTranscripts(resolved));
    return answer;
  }
  tools() {
    return TOOLS;
  }
  /** By project and session: a transcript read running, and whether another was asked for meanwhile. */
  transcriptReads = /* @__PURE__ */ new Map();
  transcriptHost(project2) {
    return {
      files: this.ports.transcripts ?? nodeTranscriptFiles,
      state: () => this.logOf(project2.key).state(),
      commit: (commit) => this.withLockOn(project2, async (projectId) => {
        for (const event of commit(await this.logOf(projectId).state())) await this.appendEvent(project2, event);
      })
    };
  }
  /** Reads the session's transcripts (issue #69); a read asked for while one runs runs once more after it. */
  async readTranscriptsOf(project2, sessionId) {
    const key = `${project2.key}|${sessionId}`;
    const running = this.transcriptReads.get(key);
    if (running) {
      running.again = true;
      return;
    }
    const read = { again: true };
    this.transcriptReads.set(key, read);
    try {
      while (read.again) {
        read.again = false;
        await readSessionTranscripts(this.transcriptHost(project2), sessionId);
      }
    } finally {
      this.transcriptReads.delete(key);
    }
  }
  async sweepTranscripts(project2) {
    const log = this.logOf(project2.key);
    const sessions = await sessionsToSweep(this.ports.transcripts ?? nodeTranscriptFiles, await log.state(), await log.events(), Date.parse(this.ports.clock.now()));
    for (const sessionId of sessions) await this.readTranscriptsOf(project2, sessionId);
  }
  /**
   * Runs a Drillmaster tool call. `toolUseId`: Claude Code's id of the call, which the shim forwards;
   * the call's session is the one whose PreToolUse trace has it (issue #54), and every event the call
   * writes names it. A call with none found goes ahead without a session.
   */
  async callTool(projectDir, toolName, toolArgs, toolUseId) {
    const sessionId = toolUseId ? await this.sessionOfToolUse(projectDir, toolUseId) : void 0;
    return this.callContext.run(sessionId ? { sessionId } : {}, () => this.runToolCall(projectDir, toolName, toolArgs));
  }
  /**
   * The session of the PreToolUse trace with this tool use id, read in one turn of the project lock:
   * the hook's request came first and asked for the lock first. None in a folder that is no project yet.
   */
  async sessionOfToolUse(projectDir, toolUseId) {
    const project2 = this.resolve(projectDir);
    if (!project2) return void 0;
    return this.withLockOn(project2, async (projectId) => {
      const events = await this.logOf(projectId).events();
      const trace = events.findLast((event) => event.type === "work_trace" && event.hook === "PreToolUse" && event.tool_use_id === toolUseId);
      return trace?.type === "work_trace" ? trace.session_id : void 0;
    });
  }
  async runToolCall(projectDir, toolName, toolArgs) {
    try {
      const oldCall = refusalOfOldCall(toolName, toolArgs);
      if (oldCall) throw new UserError(oldCall);
      const project2 = this.resolve(projectDir);
      if (project2) {
        const log = this.logOf(project2.key);
        await log.events();
        if (!log.loaded) throw new UserError(log.notLoadedMessage(), 503);
      }
      switch (toolName) {
        case "workflow_get":
          return jsonResult(await this.describeWorkflow(projectDir, parseToolArgs(WorkflowGetArgs, toolArgs)));
        case "work_item_start":
          return await this.startWorkItem(projectDir, parseToolArgs(WorkItemStartArgs, toolArgs));
        case "work_item_resume":
          return await this.resumeWorkItem(projectDir, parseToolArgs(WorkItemResumeArgs, toolArgs));
        case "work_item_update":
          return await this.updateWorkItem(projectDir, parseToolArgs(WorkItemUpdateArgs, toolArgs));
        case "work_item_skip":
          return await this.skipStep(projectDir, parseToolArgs(WorkItemSkipArgs, toolArgs));
        case "work_item_report":
          return await this.reportWork(projectDir, parseToolArgs(WorkItemReportArgs, toolArgs));
        case "work_item_gate":
          return await this.handInGate(projectDir, parseToolArgs(WorkItemGateArgs, toolArgs));
        case "work_item_deliver":
          return await this.deliver(projectDir, parseToolArgs(WorkItemDeliverArgs, toolArgs));
        case "work_item_abandon":
          return await this.abandon(projectDir, parseToolArgs(WorkItemAbandonArgs, toolArgs));
        case "work_item_stop":
          return await this.stopWork(projectDir, parseToolArgs(WorkItemStopArgs, toolArgs));
        case "work_item_status": {
          const statusArgs = parseToolArgs(WorkItemStatusArgs, toolArgs);
          const statusItem = statusItemOf(await this.state(projectDir), statusArgs);
          const decidedInChat = await this.decideFromOwnerWords(projectDir, (question) => "work_item_id" in question && question.work_item_id === statusItem.work_item_id);
          const status = await this.buildWorkStatus(projectDir, statusItem.work_item_id, statusArgs);
          return jsonResult(decidedInChat.length ? { decided_in_chat: decidedInChat, ...status } : status);
        }
        case "work_item_find":
          return jsonResult(findWorkItems(await this.events(projectDir), parseToolArgs(WorkItemFindArgs, toolArgs)));
        case "query_logs":
          return await this.queryLogs(projectDir, parseToolArgs(QueryLogsArgs, toolArgs));
        case "workflow_find": {
          const findArgs = parseToolArgs(WorkflowFindArgs, toolArgs);
          return jsonResult(findWorkflowParts(foldState(await this.events(projectDir)), findArgs));
        }
        case "workflow_setup": {
          const setupArgs = parseToolArgs(SetupArgs, toolArgs);
          const { workflow } = await this.init(projectDir, { text: setupArgs.objective, measures: setupArgs.measures.map(currentMeasureName) }, { url: setupArgs.drillmaster_repository, folder: setupArgs.folder }, setupArgs.define_measures);
          return jsonResult({
            workflow,
            note: "Workflow 0.0.0 holds only the objective. Agent does its best, Owner steps in where needed, and the workflow grows from that. Commit .drillmaster with the code: it is how Drillmaster knows this folder."
          });
        }
        case "workflow_retrospective": {
          const args = parseToolArgs(RetroArgs, toolArgs);
          if (args.retro_id === void 0) return jsonResult(await this.runRetrospective(projectDir));
          if (args.analysis === void 0) return jsonResult(await this.readRetrospective(projectDir, args.retro_id));
          return jsonResult(await this.recordRetrospective(projectDir, args.retro_id, args.analysis, args.proposals ?? []));
        }
        case "workflow_stage":
          return jsonResult(await this.stage(projectDir, parseToolArgs(StageArgs, toolArgs)));
        default:
          throw new UserError(`Unknown tool: ${toolName}`, 404);
      }
    } catch (error) {
      const isCallersMistake = error instanceof UserError || error instanceof WorkflowQueryError || error instanceof Refused || error instanceof InvalidChange || error instanceof InvalidAnswer || error instanceof InvalidArtifact || error instanceof InvalidReference || error instanceof InvalidKey;
      if (isCallersMistake) return { content: [{ type: "text", text: withoutWorkItemId(error.message) }], isError: true };
      throw error;
    }
  }
  async describeWorkflow(projectDir, query) {
    const events = await this.events(projectDir);
    const state = foldState(events);
    const view = viewWorkflow(state, { ...query, stage: query.stage === void 0 ? void 0 : Number(parseRef(query.stage, "stage").name), version: query.version === void 0 ? void 0 : toSemver(query.version) });
    if (view.kind !== "overview") return view;
    const deliveredItems = measureDeliveredItems(events);
    const measures = Object.fromEntries(
      view.objective.measures.map((measure) => [
        measure,
        { last_5: averageMeasure(lastItemsWithMeasure(deliveredItems, measure), measure), all: averageMeasure(deliveredItems, measure), delivered: deliveredItems.length }
      ])
    );
    return { ...view, measures, scoreboard: scoreboardOf(events, view.version) ?? null, tokens: projectTokens(events) };
  }
  async startWorkItem(projectDir, args) {
    this.runInBackground(() => this.judgeWaitingMeasures(projectDir));
    const started = await this.runLabelled(projectDir, (state, events) => {
      refuseIfSessionHolds(state, this.sessionOfCall(), "work_item_start", { key: args.key });
      if (!state.workflow) throw new UserError(NO_WORKFLOW_YET);
      const workflow = withBuiltInStep(state.workflow);
      const key = parseNewKey(state, args.key);
      const title = parseTitle(args.title, key);
      refuseKeyOfOpenItem(state, key);
      const patch = patchOfLabels([workflow], args.labels ?? {});
      const target = args.target_stage === void 0 ? void 0 : targetStageOf(state.workflow, args.target_stage);
      const walked = startWalk(workflow, labelValuesOf(workflow, withLabels({ labels: {} }, patch).labels));
      if (walked.waitingFor.length) {
        throw new LabelsNeeded(
          `The work item can't start: it needs label ${labelsWaitedFor(walked.waitingFor)}, and they are not reported. Send them with the start, as \`labels: {"<name>": true}\` or false, and argue them in its description. Nothing is stored.`,
          labelsNeededEvent(workflow, { key }, walked.startsAt, walked.waitingFor)
        );
      }
      const startsAt = walked.startsAt;
      const startStage = workflow.stages.find((stage) => stage.n === startsAt.stage);
      if (target && startStage && startStage.n > target.n) {
        throw new UserError(
          `This work item starts at step ${startsAt.stage}.${startsAt.step}, in stage ${startStage.n} "${startStage.name}", past stage ${target.n} "${target.name}", the last this session works on (target_stage). Name a later target_stage, or leave it out. To go on with an open work item, use work_item_resume.`
        );
      }
      const name = nameOf({ key, title });
      const session = target ? { target_stage_guid: target.guid, stage_guids: state.workflow.stages.filter((stage) => stage.n <= target.n).map((stage) => stage.guid) } : {};
      return {
        patch,
        snapshot: JSON.stringify([workflow.version, startsAt, keyHolders(state, key).map((item) => item.work_item_id)]),
        record: { key },
        at: atStep(workflow, startsAt.stage, startsAt.step),
        check: { workflows: [workflow], key, name, description: args.description, at: startsAt, itemEvents: [], records: startRecordsOf(events, key) },
        store: async (project2, projectId) => {
          const agentToken = this.ports.ids.secret();
          const workItemId = this.ports.ids.next("wi");
          const whole = { publish: false };
          await this.appendEvent(
            project2,
            { type: "work_item_started", work_item_id: workItemId, issue: name, key, title, description: args.description, workflow_version: workflow.version, token_hash: hashToken(agentToken), ...walked.first.next, ...session },
            whole
          );
          if (patch.length) await this.appendEvent(project2, labelsReportedEvent(workflow, workItemId, startsAt, patch), whole);
          const after = foldState(await this.logOf(projectId).events());
          const item = after.workItems[workItemId];
          const moved = moveOn(after, item, workflow, walked.first, { alreadyThere: true });
          for (const movedEvent of moved.events) await this.appendEvent(project2, movedEvent, whole);
          this.publishInBackground(project2);
          const move = describeMove(moved);
          const answer = { work_item_id: workItemId, key, title, agent_token: agentToken, workflow_version: workflow.version, ...moved.next, ...move };
          const markdown = this.withHoldLine(
            renderStarted({ workItemId, agentToken, name, key, workflow, move, sessionStages: target ? sessionStagesOf(workflow, item) : void 0, inSession: inSession(workflow, item) }),
            item
          );
          return { markdown, answer, workItemId };
        }
      };
    });
    return this.withOwnerQuestions(projectDir, started.workItemId, started.markdown, started.answer);
  }
  async resumeWorkItem(projectDir, args) {
    if (args.key === void 0 === (args.work_item_id === void 0)) {
      throw new UserError('Name the work item to resume by exactly one of `key` and `work_item_id`: work_item_resume({key: "KEE-12"}), or with its work item id instead.');
    }
    const resumed = await this.withProjectLock(projectDir, async (projectId, project2) => {
      const { events, state } = await this.logOf(projectId).snapshot();
      const sessionId = this.sessionOfCall();
      try {
        refuseIfSessionHolds(
          state,
          sessionId,
          "work_item_resume",
          { key: args.key, work_item_id: namedItemOf(state, args)?.work_item_id },
          (held) => args.work_item_id !== void 0 ? held.work_item_id === args.work_item_id.trim() : held.key !== null && sameKey(held.key, args.key)
        );
      } catch (refusal) {
        if (refusal instanceof SessionHoldsItem) await this.appendEvent(project2, refusal.event);
        throw refusal;
      }
      const item = openItemOf(state, args);
      const takenOverFrom = sessionId && item.held_by && item.held_by !== sessionId ? item.held_by : void 0;
      const workflow = workflowOfWorkItem(state, item);
      const canMoveOn = item.status === "active" && !item.pending_gate && !item.pending_skip && item.stage !== null;
      const moved = canMoveOn ? moveOn(state, { ...item, target_stage_guid: null, stage_guids: null }, workflow, { next: { stage: item.stage, step: item.step }, done: item.gates_done }) : void 0;
      const targetWorkflow = moved?.update?.to ?? findVersion(state, item.workflow_version);
      const standsAt = moved ? moved.next.stage : item.stage;
      const target = args.target_stage === void 0 ? void 0 : targetStageOf(targetWorkflow, args.target_stage);
      if (target && standsAt !== null && target.n < standsAt) {
        throw new UserError(`The work item is already at stage ${standsAt}, past stage ${target.n} "${target.name}": name stage ${standsAt} or a later one as target_stage, or leave it out.`);
      }
      const session = target ? { target_stage_guid: target.guid, stage_guids: targetWorkflow.stages.filter((stage) => stage.n <= target.n).map((stage) => stage.guid) } : {};
      const agentToken = this.ports.ids.secret();
      await this.appendEvent(project2, { type: "work_item_resumed", work_item_id: item.work_item_id, token_hash: hashToken(agentToken), ...session, ...takenOverFrom ? { took_over_from: takenOverFrom } : {} });
      for (const movedEvent of moved?.events ?? []) await this.appendEvent(project2, movedEvent);
      const update = moved?.update;
      const after = foldState(await this.logOf(projectId).events());
      const current = after.workItems[item.work_item_id];
      const currentWorkflow = workflowOfWorkItem(after, current);
      const position = { stage: current.stage, step: current.step };
      const move = {
        ...moved ? describeMove(moved) : { next: position, done: current.gates_done },
        session_done: outsideSessionStages(currentWorkflow, current, position)
      };
      const answer = { work_item_id: current.work_item_id, key: current.key, title: current.title, agent_token: agentToken, workflow_version: current.workflow_version, stage: current.stage, step: current.step, ...move };
      const markdown = renderResumed({
        workItemId: current.work_item_id,
        agentToken,
        name: current.issue,
        workflow: currentWorkflow,
        item: current,
        sessionStages: sessionStagesOf(currentWorkflow, current),
        inSession: inSession(currentWorkflow, current),
        outsideSession: outsideSessionStages(currentWorkflow, current, current),
        update: update && describeUpdate(update),
        move
      });
      const takeOver = takenOverFrom ? `${heldNameOf(current)} was held by another session, last active ${lastActiveOf(events, takenOverFrom) ?? "at an unknown time"}; its token is now void.` : void 0;
      return { markdown: this.withHoldLine(takeOver ? `${markdown}

${takeOver}` : markdown, current), answer, workItemId: current.work_item_id };
    });
    return this.withOwnerQuestions(projectDir, resumed.workItemId, resumed.markdown, resumed.answer);
  }
  /** Changes a work item's key, title or description: a publish moment. */
  async updateWorkItem(projectDir, args) {
    return this.withProjectLock(projectDir, async (projectId, project2) => {
      const state = foldState(await this.logOf(projectId).events());
      const item = findWorkItemByTokenHash(state, hashToken(args.token));
      if (!item) throw new UserError(UNKNOWN_TOKEN, 403);
      if (!isOpen(item)) throw new UserError(item.status === "abandoned" ? abandonedLine(item) : `Work item ${item.work_item_id} is closed: it was delivered with your post mortem, so it doesn't change any more.`);
      const { patch } = args;
      if (patch.key === void 0 && patch.title === void 0 && patch.description === void 0) throw new UserError("A patch changes at least one of key, title and description.");
      const key = patch.key === void 0 ? item.key : parseNewKey(state, patch.key);
      if (patch.key !== void 0) refuseKeyOfOpenItem(state, key, item.work_item_id);
      const title = patch.title !== void 0 ? parseTitle(patch.title, key ?? void 0) : item.title;
      if (patch.title === void 0 && patch.key !== void 0 && title) refuseTitleOfKey(title, key);
      const changes = {
        ...key !== item.key ? { key: { from: item.key, to: key } } : {},
        ...title !== item.title ? { title: { from: item.title, to: title } } : {},
        ...patch.description !== void 0 && patch.description !== item.description ? { description: { from: item.description, to: patch.description } } : {}
      };
      if (Object.keys(changes).length === 0) throw new UserError("Nothing changes: the work item already has what the patch gives.");
      await this.appendEvent(project2, { type: "work_item_edited", work_item_id: item.work_item_id, changes, ...args.why?.trim() ? { why: args.why } : {} });
      const changed = Object.entries(changes).map(([field, change]) => field === "description" ? "the description" : `${field} "${change.to}"${change.from ? ` (was "${change.from}")` : ""}`);
      const name = nameOf({ key, title });
      return workResult(`**Updated** ${item.work_item_id}: ${changed.join(", ")}. It is ${name} now.`, { work_item_id: item.work_item_id, key, title, changed: Object.keys(changes) });
    });
  }
  async skipStep(projectDir, args) {
    const requested = await this.runLabelled(projectDir, (state2, events) => {
      const item2 = findWorkItemByTokenHash(state2, hashToken(args.token));
      if (!item2) throw new UserError(UNKNOWN_TOKEN, 403);
      const workflow2 = workflowOfWorkItem(state2, item2);
      const patch = changedLabels(item2.labels, patchOfLabels([workflow2, ...state2.workflow ? [state2.workflow] : []], args.labels ?? {}));
      const decision = requestSkip(state2, item2, { ...stepOfRef(workflow2, args.step), why: args.why }, patch);
      return {
        ...this.plannedOfItem(state2, events, item2, patch, {}),
        store: async (project2) => {
          for (const newEvent of decision.events) await this.appendEvent(project2, newEvent);
          return { answer: decision.answer, workItemId: item2.work_item_id };
        }
      };
    });
    const answer = requested.answer.skip === "pending" && requested.answer.decided_by === "drillmaster" ? await this.judgeSkip(projectDir, requested.workItemId) : requested.answer;
    const state = await this.state(projectDir);
    const item = state.workItems[requested.workItemId];
    const workflow = workflowOfWorkItem(state, item);
    const markdown = "no_longer_applies" in answer ? renderNoLongerApplies(workflow, answer, item) : renderSkipOutcome(workflow, answer, item);
    return this.withOwnerQuestions(projectDir, requested.workItemId, markdown, answer);
  }
  /** Judged outside the project lock, like a Drillmaster gate. */
  async judgeSkip(projectDir, workItemId) {
    const events = await this.events(projectDir);
    const state = foldState(events);
    const item = state.workItems[workItemId];
    const request = events.filter((event) => event.type === "step_skip_requested" && event.work_item_id === workItemId).at(-1);
    const workflow = workflowOfWorkItem(state, item);
    let verdict;
    try {
      const { answer } = await this.review(this.projectOf(projectDir), { kind: SKIP_REVIEW_KIND, prompt: buildSkipPrompt(workflow, item, request, events) }, { work_item_ids: [workItemId], step_guid: request.step_guid ?? null });
      verdict = readSkipAnswer(answer);
    } catch (error) {
      verdict = { accepted: false, why: `Drillmaster could not judge the skip (${error instanceof Error ? error.message : String(error)}). Do the step.` };
    }
    return this.withProjectLock(projectDir, async (projectId, project2) => {
      const current = foldState(await this.logOf(projectId).events());
      const currentItem = current.workItems[workItemId];
      if (currentItem.pending_skip?.decided_by !== "drillmaster") return { skip: "pending", stage: request.stage, step: request.step, note: "The skip was decided while Drillmaster judged it. Check work_item_status." };
      const decision = decideSkip(current, currentItem, { ...verdict, by: "drillmaster" });
      for (const newEvent of decision.events) await this.appendEvent(project2, newEvent);
      return decision.answer;
    });
  }
  /**
   * Stores a call's events. The files of `artifacts` are saved under the event that carries them (a
   * report, or a gate hand-in), its id allocated first; a call that stores no such event saves none.
   */
  async storeEvents(project2, projectId, workItemId, events, artifacts) {
    const stored = [];
    for (const newEvent of events) {
      if (artifacts.length && (newEvent.type === "work_reported" || newEvent.type === "gate_submitted")) {
        const log = this.logOf(projectId);
        if (!log.loaded) throw new UserError(log.notLoadedMessage(), 503);
        const id = this.ports.ids.next("ev");
        const saved = await Promise.all(artifacts.map((artifact) => this.ports.artifacts.save(projectId, workItemId, artifact, id)));
        try {
          stored.push(await this.appendEvent(project2, { ...newEvent, artifacts: saved }, { id }));
        } catch (error) {
          await Promise.all(saved.map((artifact) => this.ports.artifacts.remove(projectId, workItemId, artifact.name).catch(() => {
          })));
          throw error;
        }
      } else stored.push(await this.appendEvent(project2, newEvent));
    }
    return stored;
  }
  async reportWork(projectDir, args) {
    const files = await readFromWorkFolder(projectDir, args.artifacts);
    const reported = await this.withProjectLock(projectDir, async (projectId, project2) => {
      const state = foldState(await this.logOf(projectId).events());
      if (!state.workflow) throw new UserError(NO_WORKFLOW_YET);
      const item = findWorkItemByTokenHash(state, hashToken(args.token));
      if (!item) throw new UserError(UNKNOWN_TOKEN, 403);
      const workflow = workflowOfWorkItem(state, item);
      const decision = recordReport(workflow, item, { kind: args.kind, text: args.text, why: args.why, ...args.step === void 0 ? {} : stepOfRef(workflow, args.step) });
      const stored = await this.storeEvents(project2, projectId, item.work_item_id, decision.events, files);
      const artifacts = stored.flatMap((event) => event.type === "work_reported" ? (event.artifacts ?? []).map((artifact) => artifact.name) : []);
      return { recorded: decision.answer, answer: { ...decision.answer, ...artifacts.length ? { artifacts } : {} }, workItemId: item.work_item_id, artifacts };
    });
    const markdown = renderReported(String(reported.recorded.recorded), { stage: reported.recorded.stage, step: reported.recorded.step }, reported.artifacts);
    return this.withOwnerQuestions(projectDir, reported.workItemId, markdown, reported.answer, false);
  }
  async handInGate(projectDir, args) {
    const files = await readFromWorkFolder(projectDir, args.artifacts);
    const outcome = await this.runLabelled(projectDir, (state2, events) => {
      if (!state2.workflow) throw new UserError(NO_WORKFLOW_YET);
      const item2 = findWorkItemByTokenHash(state2, hashToken(args.token));
      if (!item2) throw new UserError(UNKNOWN_TOKEN, 403);
      const workflow2 = workflowOfWorkItem(state2, item2);
      const at = stepOfRef(workflow2, args.step);
      const patch = changedLabels(item2.labels, patchOfLabels([workflow2, state2.workflow], args.labels ?? {}));
      const captureTraces = workTracesOf(events, item2.work_item_id, at).filter((trace) => trace.captures?.length).map((trace) => trace.id);
      const decision = handInGate(state2, item2, { ...at, self_check: args.self_check_report, text: args.text }, captureTraces, patch);
      return {
        ...this.plannedOfItem(state2, events, item2, patch, { handIn: args.text }),
        // The files are saved once the call's refusals and label test ran for the last time, just before its events are stored.
        store: async (project2, projectId) => {
          const stored = await this.storeEvents(project2, projectId, item2.work_item_id, decision.events, files);
          const submitted = stored.find((event) => event.type === "gate_submitted");
          return { answer: decision.answer, gateSubmissionToJudge: submitted?.type === "gate_submitted" && submitted.gate === "drillmaster" ? submitted.id : void 0, workItemId: item2.work_item_id };
        }
      };
    });
    const answer = outcome.gateSubmissionToJudge ? await this.judgeDrillmasterGate(projectDir, outcome.gateSubmissionToJudge) : outcome.answer;
    const state = await this.state(projectDir);
    const item = state.workItems[outcome.workItemId];
    const workflow = workflowOfWorkItem(state, item);
    const markdown = "no_longer_applies" in answer ? renderNoLongerApplies(workflow, answer, item) : renderGateOutcome(workflow, answer, item);
    return this.withOwnerQuestions(projectDir, outcome.workItemId, markdown, answer, true);
  }
  /** Delivers the work item with Agent's post mortem, in one call: Drillmaster's post mortem follows. */
  async deliver(projectDir, args) {
    const delivered = await this.withProjectLock(projectDir, async (projectId, project2) => {
      const events2 = await this.logOf(projectId).events();
      const state = foldState(events2);
      if (!state.workflow) throw new UserError(NO_WORKFLOW_YET);
      const item = findWorkItemByTokenHash(state, hashToken(args.token));
      if (!item) throw new UserError(UNKNOWN_TOKEN, 403);
      const workflow = workflowOfWorkItem(state, item);
      const { keep, change } = postMortemOf(args.post_mortem);
      const postMortem = { keep: resolveFeedback(workflow, keep, TOOL_NAMES, "refuse"), change: resolveFeedback(workflow, change, TOOL_NAMES, "refuse") };
      const decision = deliverWorkItem(item, { summary: summaryOf(events2, item.work_item_id), postMortem });
      for (const newEvent of decision.events) await this.appendEvent(project2, newEvent);
      return { answer: decision.answer, workItemId: item.work_item_id };
    });
    this.runInBackground(() => this.judgeWaitingMeasures(projectDir));
    let markdown = renderDelivered(delivered.answer);
    const events = await this.events(projectDir);
    const due = retrospectiveDue(foldState(events), events);
    if (due) markdown += `

A workflow retrospective is due: ${due}. Suggest it to Owner (/drillmaster:retrospective); Owner decides when.`;
    return this.withOwnerQuestions(projectDir, delivered.workItemId, markdown, delivered.answer, false);
  }
  /**
   * Stops work on a work item (issue #54): the session holding it no longer does, and it stays open
   * at its step. Agent's call, as a report is; Owner's words read in it are read as deliver's are.
   */
  async stopWork(projectDir, args) {
    if (!args.why.trim()) throw new UserError("A stop needs `why`: why work stops here, and what is left.");
    const workItemId = await this.withProjectLock(projectDir, async (projectId, project2) => {
      const state = foldState(await this.logOf(projectId).events());
      const item = findWorkItemByTokenHash(state, hashToken(args.token));
      if (!item) throw new UserError(UNKNOWN_TOKEN, 403);
      const name = heldNameOf(item);
      if (item.status === "abandoned") throw new Refused(`${abandonedLine(item)} It holds no session.`);
      if (item.status === "delivered") throw new Refused(`Work item ${name} is delivered: it is closed and holds no session.`);
      if (item.stopped) throw new Refused(`Work on ${name} is already stopped, at ${item.stopped.at}: ${item.stopped.why}`);
      await this.appendEvent(project2, { type: "work_item_stopped", work_item_id: item.work_item_id, why: args.why, stage: item.stage, step: item.step });
      return item.work_item_id;
    });
    const answerOf = (item) => ({ stopped: item.key ?? item.work_item_id, stage: item.stage, step: item.step, why: args.why });
    const markdownOf = (state) => {
      const item = state.workItems[workItemId];
      const name = heldNameOf(item);
      const at = item.stage === null ? "past its last work step" : `at step ${item.stage}.${item.step}`;
      const resumeCall = item.key ? `work_item_resume({key: "${item.key}"})` : "work_item_resume, by its work item id";
      const waits = item.status === "active" && waitsOnOwner(item) ? ` Owner's words on it count only in a session on ${name}: Owner decides it after ${name} is resumed.` : "";
      return `Work item ${name} is stopped ${at}. This session holds no work item now: start or resume one. ${name} stays open; any session resumes it with ${resumeCall}.${waits}`;
    };
    return this.withOwnerQuestions(projectDir, workItemId, markdownOf, answerOf((await this.state(projectDir)).workItems[workItemId]), false);
  }
  /**
   * Abandons a work item Owner said to abandon (issue #44): it ends early, closed, with Agent's reason
   * and post mortem; Drillmaster's post mortem follows, as after a delivery. Drillmaster only reads
   * whether Owner said it, and can't dispute it. The reason and the post mortem are checked first,
   * since a reading of Owner's words is recorded: a refusal after it would leave a corrected call with
   * no new words to read.
   */
  async abandon(projectDir, args) {
    if (args.key === void 0 === (args.work_item_id === void 0)) {
      throw new UserError('Name the work item to abandon by exactly one of `key` and `work_item_id`: work_item_abandon({key: "KEE-12", why, post_mortem}), or with its work item id instead.');
    }
    const why = args.why.trim();
    if (!why) throw new UserError("An abandon needs `why`: why the work ends here, as Owner gave it.");
    const events = await this.events(projectDir);
    const state = foldState(events);
    if (!state.workflow) throw new UserError(NO_WORKFLOW_YET);
    const item = openItemOf(state, args, { events, action: "abandon" });
    if (item.status !== "active") throw new UserError(`Work item ${item.work_item_id} was delivered before, without your post mortem: deliver it with your post mortem instead (work_item_deliver), which closes it.`);
    const workflow = workflowOfWorkItem(state, item);
    const { keep, change } = postMortemOf(args.post_mortem);
    const postMortem = { keep: resolveFeedback(workflow, keep, TOOL_NAMES, "refuse"), change: resolveFeedback(workflow, change, TOOL_NAMES, "refuse") };
    const workItemId = item.work_item_id;
    const questionNow = (current, currentEvents) => {
      const lastMove = lastMoveOf(currentEvents, workItemId);
      return lastMove ? itemAbandonQuestion(current, { work_item_id: workItemId, last_move: lastMove, why, post_mortem: postMortem }) : void 0;
    };
    const read = await this.readOwnerWords(
      projectDir,
      (question) => question.kind === "item_abandon" && question.work_item_id === workItemId,
      (current, currentEvents) => [questionNow(current, currentEvents)].filter((question) => question !== void 0)
    );
    const afterEvents = await this.events(projectDir);
    const after = foldState(afterEvents);
    const now = after.workItems[workItemId];
    if (now.status === "delivered") throw new UserError(`Work item ${now.issue} was delivered while Drillmaster read Owner's words, so it isn't abandoned.`, 409);
    if (now.status !== "abandoned") {
      const question = questionNow(after, afterEvents);
      const undecidedWhy = question ? after.ownerWordsUndecided[wordsKeyOf(question)] : void 0;
      const reason = this.ports.reviewer instanceof UnavailableReviewer ? "Drillmaster's reviewer is off, so it reads none of Owner's words: turn it on with DRILLMASTER_REVIEWER=claude, or in a sandbox start it with --reviewer claude. Nothing is stored." : read.error ? `Drillmaster could not read Owner's words: ${read.error}${/[.!?]$/.test(read.error) ? "" : "."} Nothing is stored.` : read.rejected.length ? "Owner's words say not to abandon it." : undecidedWhy ? undecidedWhy : "Drillmaster did not find Owner saying to abandon it since its last move. Words Drillmaster already read without finding it don't count twice: Owner says it again, naming the work item.";
      throw new UserError(`Work item ${now.issue} stays open. ${reason} Owner decides an abandon in Owner's own words.`, 403);
    }
    this.runInBackground(() => this.judgeWaitingMeasures(projectDir));
    const answer = { abandoned: workItemId, key: now.key, why: now.abandoned.why, at: now.abandoned.stage === null ? null : `${now.abandoned.stage}.${now.abandoned.step}`, post_mortem: "recorded", decided_in_chat: read.lines };
    const markdown = renderAbandoned(now);
    return this.withOwnerQuestions(projectDir, workItemId, markdown, answer, false);
  }
  /**
   * The result, with what waits for Owner on the work item: first Drillmaster reads what Owner already
   * said and decides what Owner accepted or rejected; what still waits is shown as information.
   */
  /** A take-up's answer: the session now holds the item (issue #54). */
  withHoldLine(markdown, item) {
    return `${markdown}

This session now holds ${heldNameOf(item)}: stop work on it (work_item_stop) before taking up another. ${ONE_ITEM_PER_SESSION}`;
  }
  /** `markdown`: the call's answer, or how to word it from the state after Owner's words were read. */
  async withOwnerQuestions(projectDir, workItemId, markdownOrWording, answer, showsLabels = true) {
    const ofWorkItem = (question) => "work_item_id" in question && question.work_item_id === workItemId;
    const decidedInChat = [];
    for (let reading = 0; reading < MAX_OWNER_WORDS_READINGS; reading++) {
      const decided = await this.decideFromOwnerWords(projectDir, ofWorkItem);
      decidedInChat.push(...decided);
      if (decided.length === 0) break;
    }
    const state = await this.state(projectDir);
    const questions = pendingOwnerQuestions(state).filter(ofWorkItem);
    const waiting = questions.length ? waitingForOwner(state, questions) : void 0;
    const item = state.workItems[workItemId];
    const markdown = typeof markdownOrWording === "string" ? markdownOrWording : markdownOrWording(state);
    const settledInChat = decidedInChat.length > 0 && (answer.verdict === "pending" && !item.pending_gate || answer.skip === "pending" && !item.pending_skip);
    const settlement = settledInChat ? (await this.events(projectDir)).findLast((event) => (event.type === "gate_verdict" || event.type === "step_skip_decided") && event.work_item_id === workItemId) : void 0;
    const outcome = settlement && "accepted" in settlement && settlement.accepted ? "accepted" : "rejected";
    const shownAnswer = settledInChat ? { ...answer, ...answer.verdict ? { verdict: outcome } : { skip: outcome }, by: "owner", via: "chat", note: void 0, next: { stage: item.stage, step: item.step }, done: item.status !== "active" || item.stage === null } : answer;
    const waitingForLabels = showsLabels ? waitingForLabelsOf(state, item).map(describeWait) : [];
    const { waiting_for_labels: _shownBefore, ...withoutLabels } = shownAnswer;
    const labelsAnswer = showsLabels ? { ...withoutLabels, ...waitingForLabels.length ? { waiting_for_labels: waitingForLabels } : {} } : shownAnswer;
    const labelsText = waitingForLabels.length && (settledInChat || !answer.waiting_for_labels) ? [renderWaitingForLabels(waitingForLabels)] : [];
    const text = [...settledInChat ? [] : [markdown], ...decidedInChat.length ? [renderDecidedInChat(decidedInChat)] : [], ...labelsText, ...waiting ? [renderWaitingForOwner(waiting)] : []].join("\n\n");
    return workResult(text, { ...labelsAnswer, ...decidedInChat.length ? { decided_in_chat: decidedInChat } : {}, ...waiting ? { waiting_for_owner: waiting } : {} });
  }
  /**
   * Drillmaster's judge reads what Owner said since each pending question's window opened, when Owner
   * said something it hasn't read yet, and decides each question Owner already accepted or rejected,
   * as Owner's decision in chat. If the judge fails, nothing is decided: the question keeps waiting.
   */
  async decideFromOwnerWords(projectDir, isOfInterest, extraQuestions = () => []) {
    return (await this.readOwnerWords(projectDir, isOfInterest, extraQuestions)).lines;
  }
  /**
   * decideFromOwnerWords, with the reading's error, if it failed. One reading stages at most one edit
   * of the staged change: another it would stage is left unread, so it is read again on words the
   * first did not use up. A staged edit on an Owner line an earlier edit used counts only where its
   * quote names something else in that line (placeOfQuote).
   */
  async readOwnerWords(projectDir, isOfInterest, extraQuestions = () => []) {
    const questionsOf = (state2, events2) => [...new Map([...pendingOwnerQuestions(state2), ...extraQuestions(state2, events2)].map((question) => [wordsKeyOf(question), question])).values()];
    const events = await this.events(projectDir);
    const state = foldState(events);
    const toRead = questionsOf(state, events).filter(isOfInterest).flatMap((question) => {
      const key = wordsKeyOf(question);
      const words2 = ownerWordsIn(events, wordsWindowOf(state, question));
      const lastOwnerWords = words2.findLast((line) => line.by === "owner");
      return lastOwnerWords && state.ownerWordsJudged[key] !== lastOwnerWords.event_id ? [{ key, question, words: words2, lastOwnerWords: lastOwnerWords.event_id }] : [];
    });
    if (toRead.length === 0) return { lines: [], rejected: [] };
    let decisions = [];
    let undecided = {};
    let error;
    try {
      const workItemIds = [...new Set(toRead.flatMap(({ question }) => "work_item_id" in question ? [question.work_item_id] : []))];
      const { answer } = await this.review(this.projectOf(projectDir), { kind: OWNER_WORDS_REVIEW_KIND, prompt: buildOwnerWordsPrompt(toRead) }, { work_item_ids: workItemIds, step_guid: null });
      decisions = readOwnerWordsAnswer(toRead, answer);
      undecided = readUndecidedReasons(toRead, answer, decisions);
    } catch (failure) {
      error = failure instanceof Error ? failure.message : String(failure);
    }
    return this.withProjectLock(projectDir, async (projectId, project2) => {
      const lines = [];
      const rejected = [];
      const unread = /* @__PURE__ */ new Set();
      let stagedOne = false;
      for (const decision of decisions) {
        const currentEvents = await this.logOf(projectId).events();
        const current = foldState(currentEvents);
        const question = questionsOf(current, currentEvents).find((candidate) => wordsKeyOf(candidate) === decision.key);
        if (!question) continue;
        const inAdvance = whyInAdvanceDoesNotCount(toRead.find((read) => read.key === decision.key), decision);
        if (inAdvance) {
          undecided[decision.key] = inAdvance;
          continue;
        }
        if (decision.decision === "rejected" && saidBeforeHandIn(events, question, decision.owner_words)) continue;
        const version = question.kind === "staged_change" ? handInVersion(current) : void 0;
        if (question.kind === "staged_change" && decision.decision === "accepted" && !namesHandIn(toRead, decision, question.hand_in, version)) {
          undecided[decision.key] = version ? `Owner's yes ("${decision.quote}") did not name workflow ${version} (or hand-in ${question.hand_in}); it counts only when it does ("approve workflow ${version}").` : `Owner's yes ("${decision.quote}") did not name hand-in ${question.hand_in}; it counts only when it does ("yes to hand-in ${question.hand_in}").`;
          continue;
        }
        if (question.kind === "item_abandon" && decision.decision === "accepted") {
          const item = current.workItems[question.work_item_id];
          if (!showsItem(toRead, decision, item)) {
            undecided[decision.key] = `Owner's words ("${decision.quote}") were said in a session not on work item ${item.issue}, and don't show they mean it: Owner names it (${[item.key, item.work_item_id].filter(Boolean).join(" or ")}), or answers your question that names it.`;
            continue;
          }
        }
        let chat = decision;
        if (question.kind === "staged_edit" && decision.decision === "accepted") {
          if (stagedOne) {
            unread.add(decision.key);
            continue;
          }
          const words2 = toRead.find((read) => read.key === decision.key).words;
          const line = words2.find((candidate) => candidate.by === "owner" && candidate.event_id === decision.owner_words);
          const place = placeOfQuote(line, decision.quote, decision.quote_verbatim);
          if ("why" in place) {
            undecided[decision.key] = place.why;
            continue;
          }
          const usedUp = words2.filter((candidate) => candidate.by === "owner" && !candidate.used).map((candidate) => candidate.event_id);
          chat = { ...decision, quote_at: place.at, words_used: [.../* @__PURE__ */ new Set([...usedUp, line.event_id])] };
          stagedOne = true;
        }
        const decided = decideOwnerQuestion(current, question, chat);
        for (const newEvent of decided.events) await this.appendEvent(project2, withOwnerSession(currentEvents, newEvent));
        lines.push(...decided.lines);
        if (decision.decision === "rejected") rejected.push(decision.key);
      }
      const judged = toRead.filter(({ key }) => !unread.has(key));
      if (judged.length) await this.appendEvent(project2, { type: "owner_words_judged", judged: judged.map(({ key, lastOwnerWords }) => ({ question: key, last_words: lastOwnerWords, ...undecided[key] ? { undecided_why: undecided[key] } : {} })), ...error ? { error } : {} });
      return { lines, rejected, ...error ? { error } : {} };
    });
  }
  /**
   * Judges the measures of the delivered work items still waiting for it, oldest first, at most
   * MAX_JUDGED_AT_ONCE at a time (issue #66): one small call each, never two for the same item at once.
   */
  async judgeWaitingMeasures(projectDir) {
    const project2 = this.resolve(projectDir);
    if (project2) {
      const log = this.logOf(project2.key);
      await log.events();
      if (!log.loaded) return;
    }
    const inFlight = this.measuresInFlight.get(projectDir) ?? /* @__PURE__ */ new Set();
    this.measuresInFlight.set(projectDir, inFlight);
    const waiting = itemsWaitingForMeasures(await this.events(projectDir)).filter((workItemId) => !inFlight.has(workItemId)).slice(0, MAX_JUDGED_AT_ONCE);
    for (const workItemId of waiting) inFlight.add(workItemId);
    try {
      for (const workItemId of waiting) await this.judgeMeasures(projectDir, workItemId);
    } finally {
      for (const workItemId of waiting) inFlight.delete(workItemId);
    }
  }
  /**
   * Drillmaster's one small call on a delivered work item (issue #66): it judges the workflow's
   * measures, and writes no post mortem. With no measures in its workflow there is nothing to ask. A
   * failure is recorded, and the item is tried once more.
   */
  async judgeMeasures(projectDir, workItemId) {
    const events = await this.events(projectDir);
    const state = foldState(events);
    const item = state.workItems[workItemId];
    if (!item) return;
    const workflow = workflowOfWorkItem(state, item);
    const itemEvents = eventsOfWorkItem(events, workItemId);
    const judgedThrough = itemEvents.at(-1)?.id;
    let judged;
    if (workflow.measures.length === 0) judged = { measured: [], ...judgedThrough ? { judged_through: judgedThrough } : {} };
    else {
      try {
        const { answer } = await this.review(this.projectOf(projectDir), { kind: MEASURES_REVIEW_KIND, prompt: buildMeasuresPrompt(item, workflow, events), minTimeoutMs: MEASURES_TIMEOUT_MS }, { work_item_ids: [workItemId], step_guid: null });
        const keyCandidates = ownerKeyCandidatesOf(events, workItemId).map((candidate) => candidate.event.id);
        const measured = readMeasuresAnswer(answer, workflow, /* @__PURE__ */ new Set([...itemEvents.map((event) => event.id), ...keyCandidates]));
        judged = { measured, ...judgedThrough ? { judged_through: judgedThrough } : {} };
      } catch (error) {
        judged = { error: error instanceof Error ? error.message : String(error) };
      }
    }
    await this.withProjectLock(projectDir, async (projectId, project2) => {
      if (!itemsWaitingForMeasures(await this.logOf(projectId).events()).includes(workItemId)) return;
      await this.appendEvent(project2, { type: "measures_judged", work_item_id: workItemId, ...judged });
    });
  }
  /**
   * A retrospective (issue #66): a summary of what happened since the last one, built from the log
   * with no reviewer call. Agent analyses it with Owner, and records its analysis and proposals.
   */
  async runRetrospective(projectDir) {
    const events = await this.events(projectDir);
    const state = foldState(events);
    if (!state.workflow) throw new UserError(NO_WORKFLOW_YET);
    const reviewedItems = deliveredSinceLastRetro(state, events);
    const summary = retroSummary(state, events, TOOL_NAMES);
    return this.withProjectLock(projectDir, async (_projectId, project2) => {
      const retroId = this.ports.ids.next("retro");
      const storedEvent = await this.appendEvent(project2, { type: "retrospective_ran", retro_id: retroId, work_items: reviewedItems.map((item) => item.work_item_id), summary });
      return {
        ...toRetroView(storedEvent),
        query: { retro: retroId, retro_items: retroId },
        note: `This retrospective changes nothing. Give Owner the summary in brief, then analyse it with Owner: dig into what stands out with query_logs (with \`retro: "${retroId}"\` for the records of the time this summary covers, \`retro_items: "${retroId}"\` for every record of the work items it counts), work_item_find and work_item_status, say what you see and why, and propose changes to the workflow, each naming what it is about. When the talk is done, record your analysis and the proposals with workflow_retrospective({retro_id: "${retroId}", analysis, proposals}), then ask Owner "Shall I open staging?": a yes loads /drillmaster:stage-workflow-change, and stages no change by itself.`
      };
    });
  }
  /** A retrospective as recorded: its summary, and Agent's analysis and proposals. One from before 0.24 is not known (issue #66). */
  async readRetrospective(projectDir, retroId) {
    const events = await this.events(projectDir);
    const state = foldState(events);
    const event = events.find((candidate) => isRetrospectiveOfNow(candidate) && candidate.retro_id === retroId);
    if (!event) throw new UserError(`There is no retrospective ${retroId}.`, 404);
    return toRetroView(event, state.retros[retroId]?.noted);
  }
  /** Records Agent's analysis and proposals for a retrospective; recording again replaces them (issue #66). */
  async recordRetrospective(projectDir, retroId, analysis, proposals) {
    await this.withProjectLock(projectDir, async (projectId, project2) => {
      const events = await this.logOf(projectId).events();
      const state = foldState(events);
      if (!state.workflow) throw new UserError(NO_WORKFLOW_YET);
      if (!events.some((event) => isRetrospectiveOfNow(event) && event.retro_id === retroId)) throw new UserError(`There is no retrospective ${retroId}: record the analysis of the one workflow_retrospective({}) returned.`, 404);
      await this.appendEvent(project2, { type: "retrospective_noted", retro_id: retroId, analysis, proposals: resolveFeedback(state.workflow, proposals, TOOL_NAMES, "refuse") });
    });
    return { ...await this.readRetrospective(projectDir, retroId), note: "Recorded. It shows on the viewer's retrospectives tab, and workflow_retrospective({retro_id}) reads it later." };
  }
  async stage(projectDir, args) {
    if (args.action === "add" || args.action === "patch" || args.action === "remove") return this.editStaged(projectDir, stagedEditOf(args));
    const asked = await this.decideFromOwnerWords(projectDir, (question) => question.kind === "staged_edit");
    try {
      const result = await this.stageAction(projectDir, args);
      return asked.length ? { ...result, decided_in_chat: [...asked, ...result.decided_in_chat ?? []] } : result;
    } catch (error) {
      if (asked.length && error instanceof UserError) throw new UserError(`${asked.join(" ")} ${error.message}`, error.status);
      throw error;
    }
  }
  async stageAction(projectDir, args) {
    switch (args.action) {
      case "show": {
        const decidedInChat = await this.decideFromOwnerWords(projectDir, (question) => question.kind === "staged_change");
        const view = this.stagedView(await this.events(projectDir));
        return decidedInChat.length ? { decided_in_chat: decidedInChat, ...view } : view;
      }
      case "rebase":
        return this.rebaseStaged(projectDir, args.changes ?? []);
      case "hand_in":
        return this.handInStaged(projectDir);
      case "apply": {
        const decidedInChat = await this.decideFromOwnerWords(projectDir, (question) => question.kind === "staged_change");
        const applied = await this.applyStaged(projectDir);
        return decidedInChat.length ? { decided_in_chat: decidedInChat, ...applied } : applied;
      }
      case "drop":
        return this.dropStaged(projectDir);
      case "note":
        return this.noteStaged(projectDir, args.text);
    }
  }
  /** The staged version's note: what Owner expects from it, or what to watch (issue #66). */
  noteStaged(projectDir, text) {
    return this.withProjectLock(projectDir, async (_projectId, project2) => {
      const state = foldState(await this.events(projectDir));
      if (!state.staged) throw new UserError("Nothing is staged: a note goes with the staged change. Stage a change first (workflow_stage add).", 409);
      await this.appendEvent(project2, { type: "stage_noted", base: state.latestStagingEvent, note: text.trim() });
      return { ...this.stagedView(await this.events(projectDir)), note: text.trim() ? "The note is staged. It withdrew any hand-in: /drillmaster:commit-workflow-changes hands it in again." : "The note is removed." };
    });
  }
  /** The staged change as Agent shows it to Owner. */
  stagedView(events) {
    const state = foldState(events);
    const staged = state.staged;
    const ignored = state.ignoredStaging.length ? { ignored_from_other_machines: state.ignoredStaging } : {};
    const asking = this.waitingQuestion(state);
    if (!staged || !state.workflow) return { staged: null, ...asking, ...ignored, note: "Nothing is staged. Stage a change to the Drillmaster workflow that Owner asked for or said yes to with workflow_stage add." };
    const base = findVersion(state, staged.base_version) ?? state.workflow;
    const moved = staged.base_version !== state.workflow.version;
    let after;
    try {
      const applied = applyStagedChanges(base, staged.changes);
      after = { version: applied.workflow.version, level: applied.level };
    } catch (error) {
      after = { error: error.message };
    }
    const waiting = pendingOwnerQuestions(state).filter((question) => question.kind === "staged_change");
    return {
      changes: staged.changes.map((change, index) => ({ n: index + 1, change: change.change, purpose: change.purpose, open_items: change.open_items, level: levelOf(change.ops), ops: change.ops })),
      staged_on: staged.base_version,
      ..."error" in after ? { does_not_apply: after.error } : { after_version: after.version, level: after.level },
      ...moved ? {
        workflow_moved: {
          from: staged.base_version,
          to: state.workflow.version,
          edits: workflowEdits(base, state.workflow),
          note: "The workflow changed under the staged change. Check every change's references against the workflow as it is now (workflow_get), and rebase, giving the operations of each change whose references moved."
        }
      } : {},
      ...staged.note ? { version_note: staged.note } : {},
      hand_in: staged.hand_in ? { n: staged.hand_in.n, ...handInVersion(state) ? { version: handInVersion(state) } : {}, review: staged.hand_in.review, decided: staged.hand_in.decided } : null,
      ...waiting.length ? { waiting_for_owner: waitingForOwner(state, waiting) } : {},
      ...asking,
      ...ignored
    };
  }
  /** Agent's question that waits for Owner, and what the edit would do: shown until Owner answers. */
  waitingQuestion(state) {
    const ask = state.stageAsk;
    if (!ask) return {};
    return {
      waiting_question: {
        ask: ask.ask,
        ...callOfEdit(ask.staging),
        does: stagedAskEffect(state),
        asked_at: ask.at,
        note: "Agent asked Owner this, and it waits: Owner's yes stages it at the next workflow_stage call, and Owner's no ends it."
      }
    };
  }
  /**
   * One edit of the staged change, staged only on Owner's own words: Drillmaster reads whether Owner
   * asked for it, or said yes when Agent asked, and stages it then. Without that it stays unstaged,
   * and Agent gets the question to ask Owner.
   */
  async editStaged(projectDir, args) {
    const edit = args;
    const key = `staged_edit ${stagedEditKey(edit)}`;
    if ("ops" in args && args.ops && JSON.stringify(args.ops).length > MAX_EDIT_OPS_LENGTH) {
      throw new UserError(`Not staged: this change's workflow operations are longer than ${MAX_EDIT_OPS_LENGTH} characters, too long for Drillmaster to show Owner whole. Split it into smaller changes, and ask Owner about each.`);
    }
    if ("ops" in args && Array.isArray(args.ops) && args.ops.some((op) => op?.op === "end_experiment")) {
      throw new UserError("Not staged: there are no experiments to end since Drillmaster 0.24; drop the end_experiment operation.");
    }
    const before = await this.withProjectLock(projectDir, async () => {
      const state2 = foldState(await this.events(projectDir));
      if (!state2.workflow) throw new UserError(NO_WORKFLOW_YET);
      const staged = state2.staged;
      const base = findVersion(state2, staged?.base_version ?? state2.workflow.version) ?? state2.workflow;
      const changes = staged?.changes ?? [];
      if (args.action !== "add" && !changes[args.n - 1]) throw new UserError(changes.length ? `There is no change ${args.n}: the staged change has ${changes.length}.` : "Nothing is staged yet.");
      const after = args.action === "add" ? [...changes, { change: args.change, purpose: args.purpose, ops: args.ops, open_items: args.open_items, added_by: "new" }] : args.action === "remove" ? changes.filter((_change, index) => index !== args.n - 1) : changes.map(
        (change, index) => index === args.n - 1 ? { ...change, ...args.change ? { change: args.change } : {}, ...args.purpose ? { purpose: args.purpose } : {}, ...args.ops ? { ops: args.ops } : {}, ...args.open_items ? { open_items: args.open_items } : {} } : change
      );
      checkEdit(base, changes, after, args.action === "add" ? after.length : args.action === "remove" ? args.n - 1 : args.n);
      return { eventCount: state2.eventCount, handIn: staged?.hand_in?.n, ask: `Do you want to ${stagedEditWords(state2, edit)}?` };
    });
    const editKey = stagedEditKey(edit);
    const stagedHere = (events2) => events2.slice(before.eventCount).some((event) => event.type === "change_staged" && event.key === editKey);
    const decided = [];
    let saidNo = false;
    let error;
    for (let reading = 0; reading < 2; reading++) {
      const read = await this.readOwnerWords(projectDir, (question) => question.kind === "staged_edit", (state2) => [stagedEditQuestion(state2, edit)].filter((question) => question !== void 0));
      decided.push(...read.lines);
      saidNo ||= read.rejected.includes(key);
      error = read.error;
      if (saidNo || !read.lines.length || stagedHere(await this.events(projectDir))) break;
    }
    const events = await this.events(projectDir);
    const state = foldState(events);
    if (!stagedHere(events)) {
      if (saidNo) throw new UserError(decided.join(" "), 403);
      await this.withProjectLock(projectDir, async (_projectId, project2) => {
        const now = foldState(await this.events(projectDir));
        if (now.stageAsk?.key !== editKey) await this.appendEvent(project2, { type: "stage_asked", staging: edit, key: editKey, ask: before.ask, on_version: now.staged?.base_version ?? now.workflow.version });
      });
      const others = decided.length ? `${decided.join(" ")} ` : "";
      const why = state.ownerWordsUndecided[key];
      const found = error ? `Drillmaster could not read Owner's words: ${error}${/[.!?]$/.test(error) ? "" : "."}${/No reviewer is configured/.test(error) ? " Drillmaster's reviewer is off (DRILLMASTER_REVIEWER); turn it on with DRILLMASTER_REVIEWER=claude, or in a sandbox start it with --reviewer claude." : ""} This is not Owner's answer.` : `Drillmaster did not find Owner asking for this change to the Drillmaster workflow, or saying yes to it.${why ? ` ${why}` : ""}`;
      throw new UserError(
        `${others}Not staged: ${found} Ask Owner: "${before.ask}" It waits as your question: workflow_stage show and the viewer's process page show it, and Owner's yes stages it at your next workflow_stage call. Owner's words about files, commits or code are about git, not about the Drillmaster workflow.`,
        403
      );
    }
    const withdrawn = before.handIn ? ` Hand-in ${before.handIn} is withdrawn.` : "";
    return {
      ...this.stagedView(events),
      decided_in_chat: decided,
      note: `Staged. Owner sees the Drillmaster workflow after the staged changes on the viewer's process page.${withdrawn} A yes stages one change: ask Owner about the next. When Owner is happy with it, /drillmaster:commit-workflow-changes hands it in and asks Owner.`
    };
  }
  rebaseStaged(projectDir, rewritten) {
    return this.withProjectLock(projectDir, async (_projectId, project2) => {
      const state = foldState(await this.events(projectDir));
      const staged = state.staged;
      if (!staged || !state.workflow) throw new UserError("Nothing is staged.");
      if (staged.base_version === state.workflow.version && rewritten.length === 0) return { ...this.stagedView(await this.events(projectDir)), note: `The staged change is already on workflow ${state.workflow.version}.` };
      for (const change of rewritten) if (!staged.changes[change.n - 1]) throw new UserError(`There is no change ${change.n}: the staged change has ${staged.changes.length}.`);
      const changes = staged.changes.map((change, index) => ({ ...change, ops: rewritten.find((candidate) => candidate.n === index + 1)?.ops ?? change.ops }));
      checkRebase(findVersion(state, staged.base_version) ?? state.workflow, staged.changes, state.workflow, changes);
      await this.appendEvent(project2, { type: "stage_rebased", base: state.latestStagingEvent, version: state.workflow.version, ...rewritten.length ? { ops: rewritten.map((change) => ({ n: change.n, ops: change.ops })) } : {} });
      return { ...this.stagedView(await this.events(projectDir)), note: `The staged change is now on workflow ${state.workflow.version}. When Owner is happy with it, /drillmaster:commit-workflow-changes hands it in again and asks Owner.` };
    });
  }
  async handInStaged(projectDir) {
    const events = await this.events(projectDir);
    const state = foldState(events);
    const staged = state.staged;
    if (!staged || !state.workflow) throw new UserError("Nothing is staged. Stage what Owner agrees first (workflow_stage add).");
    if (staged.base_version !== state.workflow.version) throw new UserError(`The workflow changed under the staged change (${staged.base_version} to ${state.workflow.version}). Check each change's references, and rebase first (workflow_stage show says what changed).`, 409);
    if (staged.hand_in?.decided === "approved") throw new UserError(`Owner approved ${handInName(state)}: apply it (workflow_stage apply), as /drillmaster:commit-workflow-changes does. It is not handed in again.`, 409);
    const after = applyStagedChanges(state.workflow, staged.changes);
    const { answer } = await this.review(this.projectOf(projectDir), { kind: STAGE_REVIEW_KIND, prompt: buildStageReviewPrompt(state, events, staged, after.workflow, TOOLS), minTimeoutMs: RETROSPECTIVE_TIMEOUT_MS }, { work_item_ids: [], step_guid: null }).catch((error) => {
      throw new UserError(`Drillmaster could not review the staged change: ${error instanceof Error ? error.message : String(error)}`);
    });
    const reviewed = readStageReviewAnswer(answer);
    return this.withProjectLock(projectDir, async (_projectId, project2) => {
      const now = foldState(await this.events(projectDir));
      if (now.latestStagingEvent !== state.latestStagingEvent) throw new UserError("The staged change changed while Drillmaster reviewed it. Show it to Owner again (workflow_stage show), and hand it in again.", 409);
      const handIn = now.handIns + 1;
      const version = after.workflow.version;
      await this.appendEvent(project2, { type: "stage_handed_in", base: now.latestStagingEvent, hand_in: handIn, ...reviewed, version });
      return {
        ...this.stagedView(await this.events(projectDir)),
        note: `Handed in as hand-in ${handIn}, which makes workflow ${version}. Show Owner every change, the note, and Drillmaster's review, and ask Owner in your own question (nothing filled in): "Approve workflow ${version} (hand-in ${handIn})" or "Send it back". A yes counts only when it names workflow ${version} or hand-in ${handIn}. workflow_stage show or apply reads Owner's answer.`
      };
    });
  }
  /** The hand-in Owner approved, applied as one workflow version, with its note; no experiment (issue #66). */
  applyStaged(projectDir) {
    return this.withProjectLock(projectDir, async (_projectId, project2) => {
      const events = await this.events(projectDir);
      const state = foldState(events);
      const staged = state.staged;
      if (!staged || !state.workflow) throw new UserError("Nothing is staged.", 409);
      const handIn = staged.hand_in;
      if (!handIn) throw new UserError("The staged change is not handed in. /drillmaster:commit-workflow-changes hands it in and asks Owner.", 409);
      if (handIn.decided !== "approved") {
        const undecidedWhy = state.ownerWordsUndecided[`staged_change hand-in ${handIn.n}`];
        throw new UserError(
          handIn.decided === "declined" ? `Owner sent ${handInName(state)} back. Stage what Owner asks (/drillmaster:stage-workflow-change), then run /drillmaster:commit-workflow-changes again.` : `Owner has not approved ${handInName(state)}. Owner decides it in Owner's own words, naming it ("${handInVersion(state) ? `approve workflow ${handInVersion(state)}` : `yes to hand-in ${handIn.n}`}"); apply reads Owner's answer.${undecidedWhy ? ` Drillmaster read Owner's latest words and did not decide it: ${undecidedWhy}` : ""}`,
          403
        );
      }
      const workflow = state.workflow;
      if (staged.base_version !== workflow.version) throw new UserError(`The workflow changed under the staged change (${staged.base_version} to ${workflow.version}). Check each change's references, rebase, and hand it in again.`, 409);
      const after = applyStagedChanges(workflow, staged.changes);
      const title = stagedTitle(staged.changes);
      const next = after.workflow;
      const goThrough = goThroughSteps(staged.changes, after.effects);
      await this.pushWorkflowFirst(project2, workflow, next, [`workflow ${next.version}: ${title}`, ...staged.changes.length > 1 ? ["", ...staged.changes.map((change) => `- ${change.change}`)] : []].join("\n"));
      await this.appendEvent(project2, {
        type: "workflow_changed",
        workflow: next,
        reason: title,
        level: after.level,
        staged: {
          hand_in: handIn.n,
          // Kept for older machines that import this event (issue #64); nothing reads it now.
          retro_ids: [],
          changes: staged.changes.map((change) => ({ change: change.change, purpose: change.purpose, open_items: change.open_items })),
          ...staged.note ? { note: staged.note } : {}
        },
        ...goThrough.length ? { go_through: goThrough } : {}
      });
      const openItems = Object.values(state.workItems).filter((item) => item.status === "active").map((item) => item.work_item_id);
      return {
        hand_in: handIn.n,
        workflow_version: next.version,
        level: after.level,
        changes: staged.changes.map((change) => ({ change: change.change, open_items: change.open_items })),
        ...staged.note ? { version_note: staged.note } : {},
        ...openItems.length ? { note: `Open work items (${openItems.join(", ")}) stay on their workflow version until their next step that allows the update; go-through changes reach them at their next step.` } : {}
      };
    });
  }
  async dropStaged(projectDir) {
    const before = foldState(await this.events(projectDir));
    if (!before.staged) throw new UserError("Nothing is staged.");
    const decided = await this.decideFromOwnerWords(projectDir, (question) => question.kind === "staged_drop", (state2) => [stagedDropQuestion(state2)].filter((question) => question !== void 0));
    const state = foldState(await this.events(projectDir));
    if (state.staged) {
      const why = state.ownerWordsUndecided[`staged_drop ${state.staged.last_edit.event}`];
      throw new UserError(`Drillmaster did not find Owner saying to drop the staged change since its last edit, so it stays.${why ? ` ${why}` : ""} Owner decides it in Owner's own words.`, 403);
    }
    return { dropped: true, decided_in_chat: decided };
  }
  /** A workflow change applies only once main of the Drillmaster repository has it. */
  async pushWorkflowFirst(project2, current, next, message) {
    const publisher = this.publisherFor(project2);
    if (!publisher) return;
    await this.inRepositoryChain(project2, async () => {
      const hold = await this.repositoryHoldOf(project2, publisher);
      if (hold) throw new UserError(`This server writes nothing to the Drillmaster repository while ${hold.reason}. Owner's approval stands: once that is done, apply again.`, 409);
      await publisher.pushWorkflow(current, next, message);
    }).catch((error) => {
      if (error instanceof UserError) throw error;
      const reason = error instanceof Error ? error.message : String(error);
      throw new UserError(`The Drillmaster repository didn't take workflow ${next.version}, so it doesn't apply: ${reason}. Owner's approval stands: once the repository takes it, apply again.`, 409);
    });
  }
  /**
   * Runs a call that reports labels (issue #39), as a Drillmaster gate is judged. `plan` runs the
   * call's refusals and the label test on the state as it is, and says what to store. When the call
   * adds or flips a label, Drillmaster checks those labels outside the project lock, so hooks keep
   * flowing; then, in the lock again, the call is planned again and refused when the work item moved
   * meanwhile. Every check is recorded. A disagreement, or a check that failed, refuses the call. A
   * refusal for labels not reported is logged, though nothing of the call is stored.
   */
  async runLabelled(projectDir, plan) {
    const planIn = async (projectId, project2) => {
      const events = await this.logOf(projectId).events();
      try {
        return plan(foldState(events), events);
      } catch (refusal) {
        if (refusal instanceof LabelsNeeded || refusal instanceof SessionHoldsItem) await this.appendEvent(project2, refusal.event);
        throw refusal;
      }
    };
    const first = await this.withProjectLock(projectDir, async (projectId, project2) => {
      const planned2 = await planIn(projectId, project2);
      return planned2.patch.length ? { kind: "check", planned: planned2 } : { kind: "stored", stored: await planned2.store(project2, projectId) };
    });
    if (first.kind === "stored") return first.stored;
    const planned = first.planned;
    const checkedStep = "work_item_id" in planned.record ? planned.at.step_guid ?? null : null;
    const checked = await this.checkLabels(this.projectOf(projectDir), { ...planned.check, labels: planned.patch }, checkedStep);
    return this.withProjectLock(projectDir, async (projectId, project2) => {
      await this.appendEvent(project2, {
        type: "labels_checked",
        ...planned.record,
        ...planned.at,
        labels: [...planned.patch],
        ..."error" in checked ? { accepted: false, why: checked.error, error: checked.error } : { accepted: checked.accepted, why: checked.why }
      });
      const atStart = "key" in planned.record;
      if ("error" in checked) {
        const reviewerOff = this.ports.reviewer instanceof UnavailableReviewer;
        const what = atStart ? "tell Owner" : "report the impediment (work_item_report) and tell Owner";
        throw new UserError(
          reviewerOff ? `Drillmaster could not check your labels (${checked.error}), so nothing is stored: no reviewer is on. ${what[0].toUpperCase()}${what.slice(1)}.` : `Drillmaster could not check your labels (${checked.error}), so nothing is stored. Call again; if it keeps failing, ${what}.`,
          503
        );
      }
      if (!checked.accepted) {
        throw new UserError(
          [
            `Drillmaster disagrees with your labels, so nothing is stored. ${checked.why}`,
            "",
            atStart ? "Correct them and start again, or argue them in the description and send them again." : "Correct them and call again, or argue them in a decision report (work_item_report) before the call and send them again."
          ].join("\n"),
          409
        );
      }
      const again = await planIn(projectId, project2);
      if (again.snapshot !== planned.snapshot || JSON.stringify(again.patch) !== JSON.stringify(planned.patch)) throw new UserError(atStart ? START_CHANGED_WHILE_CHECKED : CHANGED_WHILE_CHECKED, 409);
      return again.store(project2, projectId);
    });
  }
  /** Drillmaster's check of the labels a call reports: its answer, or why it could not check. */
  async checkLabels(project2, check, stepGuid) {
    try {
      const booking = check.workItemId ? { work_item_ids: [check.workItemId], step_guid: stepGuid } : { work_item_ids: [], ...check.key !== void 0 ? { key: check.key } : {}, step_guid: null };
      const { answer } = await this.review(project2, { kind: LABELS_REVIEW_KIND, prompt: buildLabelsPrompt(check) }, booking);
      return readLabelsAnswer(answer);
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) };
    }
  }
  /** What a call on a work item reports and Drillmaster checks, but what it stores. */
  plannedOfItem(state, events, item, patch, extra) {
    const workflow = workflowOfWorkItem(state, item);
    const at = { stage: item.stage, step: item.step };
    return {
      patch,
      // What must not move while Drillmaster checks: the token, the position, a pending gate or skip, and the labels.
      snapshot: JSON.stringify([item.token_hash, item.status, item.workflow_version, item.stage, item.step, item.gates_done, item.pending_gate, item.pending_skip, item.labels]),
      record: { work_item_id: item.work_item_id },
      at: atStep(workflow, at.stage, at.step),
      check: {
        workflows: [workflow, ...state.workflow ? [state.workflow] : []],
        workItemId: item.work_item_id,
        ...item.key ? { key: item.key } : {},
        name: item.issue,
        description: item.description,
        at,
        ...extra,
        itemEvents: eventsOfWorkItem(events, item.work_item_id),
        records: labelRecordsOf(events, item.work_item_id)
      }
    };
  }
  async judgeDrillmasterGate(projectDir, submissionId) {
    const events = await this.events(projectDir);
    const submission = events.find((event) => event.type === "gate_submitted" && event.id === submissionId);
    const state = foldState(events);
    const item = state.workItems[submission.work_item_id];
    const workflow = workflowOfWorkItem(state, item);
    let judgement;
    try {
      const { answer } = await this.review(this.projectOf(projectDir), { kind: GATE_REVIEW_KIND, prompt: buildGatePrompt(workflow, item, submission, events) }, { work_item_ids: [item.work_item_id], step_guid: submission.step_guid ?? null });
      judgement = readGateAnswer(workflow, submission, answer);
    } catch (error) {
      judgement = { error: error instanceof Error ? error.message : String(error) };
    }
    return this.withProjectLock(projectDir, async (projectId, project2) => {
      const currentItem = foldState(await this.logOf(projectId).events()).workItems[item.work_item_id];
      const stillPending = currentItem?.pending_gate?.gate === "drillmaster" && currentItem.pending_gate.stage === submission.stage && currentItem.pending_gate.step === submission.step;
      if (currentItem?.status === "abandoned") return { verdict: "superseded", note: "The work item was abandoned while Drillmaster was judging this gate." };
      if (!stillPending) return { verdict: "superseded", note: "This gate was decided while Drillmaster was judging it. Check work_item_status." };
      const gatePosition = { work_item_id: item.work_item_id, ...atStep(workflow, submission.stage, submission.step) };
      if ("error" in judgement) {
        await this.appendEvent(project2, { type: "review_failed", ...gatePosition, error: judgement.error });
        return {
          verdict: "pending",
          gate: "drillmaster",
          ...gatePosition,
          note: `Drillmaster could not judge this gate (${judgement.error}). Hand the gate in again, or report the impediment.`
        };
      }
      const { verdict } = judgement;
      await this.appendEvent(project2, { type: "gate_verdict", ...gatePosition, by: "drillmaster", ...verdict });
      const afterVerdict = foldState(await this.logOf(projectId).events());
      const moved = verdict.accepted ? moveOn(afterVerdict, afterVerdict.workItems[item.work_item_id], workflow, verdict, { doneNow: [gatePosition.step_guid] }) : void 0;
      for (const movedEvent of moved?.events ?? []) await this.appendEvent(project2, movedEvent);
      return {
        verdict: verdict.accepted ? "accepted" : "rejected",
        by: "drillmaster",
        rule: verdict.rule,
        why: verdict.why,
        stage: submission.stage,
        step: submission.step,
        ...moved ? describeMove(moved) : { next: verdict.next, done: verdict.done, session_done: false }
      };
    });
  }
  /** The status of a work item, whichever way the call named it. */
  async buildWorkStatus(projectDir, workItemId, args) {
    const events = await this.events(projectDir);
    const state = foldState(events);
    const item = state.workItems[workItemId];
    const waitingForLabels = waitingForLabelsOf(state, item).map(describeWait);
    const status = {
      work_item_id: item.work_item_id,
      key: item.key,
      title: item.title,
      workflow_version: item.workflow_version,
      status: item.status,
      ...item.abandoned ? { abandoned: item.abandoned } : {},
      ...holdingOf(item, sessionsLastActive(events)),
      stage: item.stage,
      step: item.step,
      pending_gate: item.pending_gate,
      gates_done: item.gates_done,
      ...item.pr ? { pr: item.pr } : {},
      ...item.summary !== null ? { summary: item.summary } : {},
      ...item.artifacts.length ? { artifacts: item.artifacts.map((artifact) => artifact.name) } : {},
      sessions: item.sessions,
      traces: item.traces,
      reports: item.reports,
      rejections: item.rejections,
      post_mortems: item.post_mortems.filter((author) => author === "agent"),
      description: item.description,
      // By the name the item's version gives each label, else the latest's: a rename shows, and two labels of one name stay apart.
      labels: Object.fromEntries(namedLabelsOf(state, item).map((label) => [label.name, label.value])),
      ...waitingForLabels.length ? { waiting_for_labels: waitingForLabels } : {},
      passed_steps: stepNamesOf(workflowOfWorkItem(state, item), item.passed_step_guids),
      skipped_steps: stepNamesOf(workflowOfWorkItem(state, item), item.skipped_step_guids),
      pending_skip: item.pending_skip,
      last_update: item.last_update,
      session_stages: sessionStagesOf(workflowOfWorkItem(state, item), item),
      // Round 31 (D23): its working time, and time, tokens and cost per stage and step.
      ...workItemStepsOf(events, item.work_item_id)
    };
    const verdicts = events.filter((event) => event.type === "gate_verdict" && event.work_item_id === item.work_item_id);
    status.last_verdict = verdicts.at(-1) ?? null;
    const ownerQuestions = pendingOwnerQuestions(state).filter((question) => question.kind !== "staged_edit" && (!("work_item_id" in question) || question.work_item_id === item.work_item_id));
    if (ownerQuestions.length) status.waiting_for_owner = waitingForOwner(state, ownerQuestions);
    if (args.stage !== void 0 || args.step !== void 0) {
      const atStep2 = args.step !== void 0 ? stepPosition(parseRef(args.step, "step").name) ?? {} : { stage: Number(parseRef(args.stage, "stage").name) };
      status.captured = {
        reports: workReportsOf(events, item.work_item_id, atStep2),
        traces: workTracesOf(events, item.work_item_id, atStep2).map(({ raw: _raw, ...trace }) => trace)
      };
    }
    Object.assign(status, itemHistoryOf(events, state, item));
    return status;
  }
  /**
   * query_logs (issue #74): records of everything recorded, read from one snapshot of the log in
   * memory, outside the project lock; or one artifact's content, when the project allows it.
   */
  async queryLogs(projectDir, args) {
    const { artifact, ...query } = args;
    if (artifact) {
      const others = Object.entries(query).filter(([, value]) => value !== void 0).map(([key]) => key);
      if (others.length) throw new UserError(`\`artifact\` reads one artifact and takes nothing else: call query_logs({artifact: {item, name}}) alone, not with ${others.join(", ")}.`);
      return this.readArtifactForAgent(projectDir, artifact.item.trim(), artifact.name);
    }
    const snapshot = await this.logOf(this.projectOf(projectDir).key).snapshot();
    try {
      return jsonResult(queryLog(
        {
          events: snapshot.events,
          state: snapshot.state,
          toolNames: TOOL_NAMES,
          extraMeasures: { names: ["working_seconds"], of: (events, workItemId) => ({ working_seconds: workingSecondsOf(events, workItemId, snapshot.state) }) }
        },
        query
      ));
    } catch (error) {
      if (error instanceof QueryRefused) throw new UserError(error.message);
      throw error;
    }
  }
  /** One artifact's content, whole, as uploaded (issue #74, Owner's Q4): when the committed `.drillmaster` allows it. */
  async readArtifactForAgent(projectDir, itemRef, name) {
    const project2 = this.projectOf(projectDir);
    if (!readArtifactsAllowed(projectDir)) {
      throw new UserError(
        "Reading artifacts is off in this project. `\"read_artifacts\": true` in the project's .drillmaster, committed, turns it on: Owner decides it. Records still show each artifact's name, type and size.",
        403
      );
    }
    const state = await this.state(projectDir);
    const byId = state.workItems[itemRef];
    const found = byId ? [byId] : Object.values(state.workItems).filter((item2) => item2.key !== null && sameKey(item2.key, itemRef));
    if (!found.length) throw new UserError(`There is no work item ${itemRef}. ${FIND_POINTER}`, 404);
    if (found.length > 1) throw new UserError([`Several work items have key ${itemRef}, so it doesn't tell which artifact to read:`, ...found.map((item2) => itemLine(item2)), "Name one by its work_item_id instead."].join("\n"), 409);
    const item = found[0];
    const recorded = item.artifacts.find((candidate) => candidate.name === name);
    if (!recorded) {
      const list = item.artifacts.map((candidate) => `${candidate.name} (${candidate.media_type}, ${candidate.bytes} bytes)`);
      throw new UserError(`Work item ${item.work_item_id} has no artifact ${name}. ${list.length ? `Its artifacts: ${list.join(", ")}.` : "It has no artifacts."}`, 404);
    }
    const read = await this.artifact(project2.key, item.work_item_id, name).catch(() => void 0);
    if (!read) throw new UserError(`Artifact ${name} of ${item.work_item_id} is on neither this machine nor its clone of the Drillmaster repository yet: the machine that attached it has not pushed it.`, 404);
    const bytes = Buffer.from(read.bytes);
    const about = `${name} of ${item.key ?? item.work_item_id}: ${read.mediaType}, ${bytes.length} bytes.`;
    if (RASTER_IMAGES.has(read.mediaType)) return { content: [{ type: "text", text: about }, { type: "image", data: bytes.toString("base64"), mimeType: read.mediaType }] };
    try {
      return { content: [{ type: "text", text: new TextDecoder("utf-8", { fatal: true }).decode(bytes) }] };
    } catch {
      return {
        content: [
          { type: "text", text: `${about} It is not UTF-8 text: its bytes follow, whole.` },
          { type: "resource", resource: { uri: `drillmaster-artifact://${item.work_item_id}/${encodeURIComponent(name)}`, mimeType: read.mediaType, blob: bytes.toString("base64") } }
        ]
      };
    }
  }
};
var RASTER_IMAGES = /* @__PURE__ */ new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);
function itemHistoryOf(events, state, item) {
  const tokens = itemTokensView(events, item.work_item_id);
  const shortTotals = (totals) => totals ? { tokens: totals.tokens, cost: totals.cost, lines: totals.lines.map((line) => ({ model: line.model, tokens: line.tokens, cost: line.cost })) } : null;
  const history = {
    tokens: { agent: shortTotals(tokens.agent), agent_after_delivery: shortTotals(tokens.agent_after_delivery), drillmaster: shortTotals(tokens.drillmaster), drillmaster_calls: tokens.drillmaster_calls, ...tokens.partial.length ? { partial: tokens.partial } : {} }
  };
  const row = item.status === "delivered" ? measureDeliveredItems(events).find((measured) => measured.work_item_id === item.work_item_id) : void 0;
  if (row) {
    const versionsNewestFirst = [...state.versions].reverse();
    const workflow = findVersion(state, row.workflow_version) ?? state.workflow;
    const stepName2 = (guid) => guid === null ? null : stepLabel(versionsNewestFirst, workflow, guid);
    const judged = judgedMeasuresOf(events).get(item.work_item_id) ?? [];
    history.measures = {
      version: row.workflow_version,
      delivered_at: row.delivered_at,
      values: row.values,
      rejections_by_step: Object.fromEntries(Object.entries(row.rejections_by_step).map(([guid, count2]) => [guid === STEP_NOT_RECORDED ? guid : stepName2(guid), count2])),
      rejections_by_rule: row.rejections_by_rule,
      ...row.left_out ? { left_out: row.left_out } : {},
      occurrences: Object.fromEntries(judged.map((judgement) => [judgement.measure, judgement.occurrences.map((occurrence) => ({ step: stepName2(occurrence.step_guid), why: occurrence.why, events: occurrence.events }))]))
    };
  }
  const postMortem = events.findLast((event) => event.type === "post_mortem_written" && event.work_item_id === item.work_item_id && event.author === "agent");
  if (postMortem?.type === "post_mortem_written") history.post_mortem = { keep: postMortem.keep.map((entry) => ({ refs: entry.refs.map((ref) => ref.ref), text: entry.text })), change: postMortem.change.map((entry) => ({ refs: entry.refs.map((ref) => ref.ref), text: entry.text })) };
  return history;
}
function statusItemOf(state, args) {
  const given = ["token", "key", "work_item_id"].filter((field) => args[field] !== void 0);
  if (given.length !== 1) {
    throw new UserError(
      `Name the work item by exactly one of \`token\`, \`key\` and \`work_item_id\`: work_item_status({token}) for your own work item, or {key: "KEE-12"} or {work_item_id} for any work item of the project, with stage? or step? beside it${given.length ? `, not ${given.join(" and ")}` : ""}.`
    );
  }
  if (args.token !== void 0) {
    const item = findWorkItemByTokenHash(state, hashToken(args.token));
    if (!item) throw new UserError(UNKNOWN_TOKEN, 403);
    return item;
  }
  if (args.work_item_id !== void 0) {
    const item = state.workItems[args.work_item_id.trim()];
    if (!item) throw new UserError(`There is no work item ${args.work_item_id}. ${FIND_POINTER}`);
    return item;
  }
  const key = args.key.trim();
  const delivered = Object.values(state.workItems).filter((item) => item.status === "delivered" && !isOpen(item) && item.key !== null && sameKey(item.key, key));
  const ranks = [openItemsWithKey(state, key), abandonedItemsWithKey(state, key), delivered];
  const found = ranks.find((items) => items.length > 0);
  if (!found) throw new UserError(`No work item has key ${key}. ${FIND_POINTER}`);
  if (found.length > 1) throw new UserError([`Several work items have key ${key}, so it doesn't tell which to show:`, ...found.map((item) => itemLine(item)), "Name one by its work_item_id instead."].join("\n"), 409);
  return found[0];
}
function targetStageOf(workflow, ref) {
  const text = ref.trim().replace(/^stage\s+/i, "");
  const byNumber = /^\d+$/.test(text) ? workflow.stages.find((stage2) => stage2.n === Number(text)) : void 0;
  const byName = workflow.stages.filter((stage2) => stage2.name === text);
  const stage = byNumber ?? (byName.length === 1 ? byName[0] : void 0);
  if (stage) return stage;
  if (workflow.stages.length === 0) throw new UserError(`Workflow ${workflow.version} has no work stages yet, so there is no target_stage to name: leave it out.`);
  if (byName.length > 1) throw new UserError(`Several stages of workflow ${workflow.version} are named "${text}": name the target_stage by its number.`);
  throw new UserError(`There is no stage ${text} in workflow ${workflow.version}.`);
}
function refuseKeyOfOpenItem(state, key, except) {
  const holders = keyHolders(state, key).filter((item) => item.work_item_id !== except);
  const open2 = holders.filter(isOpen);
  if (!open2.length) {
    if (!holders.length) return;
    throw new UserError(
      [`Key ${key} is held by an abandoned work item, which keeps its key:`, ...holders.map((item) => itemLine(item)), "Reopening a closed work item isn't possible yet: ask Owner for the key to use instead.", FIND_POINTER].join("\n"),
      409
    );
  }
  const one = open2.length === 1;
  const resume = one ? `Resume it with work_item_resume({key: "${key}"}) instead.` : "Resume one of them by its work item id: work_item_resume({work_item_id}) instead.";
  const holding = one ? "An open work item already has" : `${open2.length} open work items already have`;
  throw new UserError([`${holding} key ${key}: a key is unique among open work items.`, ...open2.map((item) => itemLine(item)), resume, FIND_POINTER].join("\n"), 409);
}
function refuseTitleOfKey(title, key) {
  if (sameKey(title, key)) throw new InvalidKey(`The title "${title}" is the new key ${key}: give a title that says what the work item is, in \`patch.title\`.`);
  if (sameKey(title.split(/[\s:]/)[0] ?? "", key)) throw new InvalidKey(`The title starts with the new key ${key}: give it without the key, in \`patch.title\`.`);
}
function namedItemOf(state, args) {
  if (args.work_item_id !== void 0) {
    const item = state.workItems[args.work_item_id.trim()];
    return item && isOpen(item) ? item : void 0;
  }
  const matching = args.key === void 0 ? [] : openItemsWithKey(state, args.key);
  return matching.length === 1 ? matching[0] : void 0;
}
function withOwnerSession(events, newEvent) {
  if (!("owner_words" in newEvent) || typeof newEvent.owner_words !== "string" || newEvent.owner_session_id) return newEvent;
  const trace = events.find((event) => event.id === newEvent.owner_words);
  return trace?.type === "work_trace" ? { ...newEvent, owner_session_id: trace.session_id } : newEvent;
}
function lastActiveOf(events, sessionId) {
  return events.findLast((event) => event.type === "work_trace" && event.session_id === sessionId)?.at;
}
function openItemOf(state, args, options = {}) {
  const action = options.action ?? "resume";
  const open2 = Object.values(state.workItems).filter(isOpen);
  const lastMovedAt = (item) => {
    const id = options.events ? lastMoveOf(options.events, item.work_item_id) : void 0;
    return id ? options.events.find((event) => event.id === id)?.at : void 0;
  };
  const openList = open2.length ? ["The open work items:", ...open2.map((item) => itemLine(item, lastMovedAt(item)))] : ["There are no open work items."];
  if (args.work_item_id !== void 0) {
    const item = state.workItems[args.work_item_id.trim()];
    if (!item) throw new UserError([`There is no work item ${args.work_item_id}.`, ...openList, FIND_POINTER].join("\n"));
    if (item.status === "abandoned") throw new UserError(`${abandonedLine(item)} Its key stays with it.`);
    if (!isOpen(item)) throw new UserError(`Work item ${item.work_item_id} is closed: it was delivered, with your post mortem.${action === "resume" ? " Start new work with work_item_start." : ""}`);
    return item;
  }
  const key = args.key;
  const matching = openItemsWithKey(state, key);
  if (matching.length === 1) return matching[0];
  if (matching.length > 1) throw new UserError([`Several open work items have key ${key.trim()}, so it doesn't tell which to ${action}:`, ...matching.map((item) => itemLine(item)), action === "resume" ? "Resume one of them by its work item id instead." : "Abandon one of them by its work item id instead."].join("\n"), 409);
  const abandoned = abandonedItemsWithKey(state, key);
  if (abandoned.length) {
    throw new UserError([`No open work item has key ${key.trim()}. It is held by abandoned work, which keeps its key; reopening a closed work item isn't possible yet:`, ...abandoned.map((item) => itemLine(item)), FIND_POINTER].join("\n"));
  }
  throw new UserError([`No open work item has key ${key.trim()}.`, ...openList, action === "resume" ? "Start a new work item with work_item_start, or resume an open one by its key or its work item id." : "Abandon an open one by its key or its work item id.", FIND_POINTER].join("\n"));
}
var readFromWorkFolder = (projectDir, paths) => Promise.all((paths ?? []).map((artifactPath) => readArtifactFromWorkFolder(projectDir, artifactPath)));
var stepNamesOf = (workflow, guids) => guids.map((guid) => refOfGuid(workflow, guid)?.name ?? guid);
var CHANGED_WHILE_CHECKED = "The work item changed while Drillmaster checked the labels, so nothing is stored. Call again.";
var START_CHANGED_WHILE_CHECKED = "The project changed while Drillmaster checked the labels of the start, so nothing is stored. Start again.";
function stepOfRef(workflow, stepRef2) {
  return stepPosition(resolveRef(workflow, stepRef2, { impliedKind: "step" }).name);
}
function parseToolArgs(schema, toolArgs) {
  const parsed = schema.safeParse(toolArgs ?? {});
  if (!parsed.success) throw new UserError(external_exports.prettifyError(parsed.error));
  return parsed.data;
}
function levelOf(ops) {
  const parsed = external_exports.array(WorkflowOp).safeParse(ops);
  return parsed.success ? levelOfOps(parsed.data) : "?";
}
function showsItem(read, decision, item) {
  const words2 = read.find((question) => question.key === decision.key)?.words ?? [];
  const index = words2.findIndex((line2) => line2.by === "owner" && line2.event_id === decision.owner_words);
  const line = words2[index];
  if (!line) return false;
  if (line.on_item) return true;
  const agentBefore = index > 0 && words2[index - 1].by === "agent" ? words2[index - 1].words : "";
  const plain = (text) => ` ${text.toLowerCase().replace(/[^\p{L}\p{N}#_-]+/gu, " ").trim()} `;
  const said = plain([line.words, decision.quote, agentBefore].join(" "));
  return [item.key, item.work_item_id, item.title].some((name) => name && plain(name).trim() !== "" && said.includes(plain(name)));
}
function namesHandIn(read, decision, handIn, version) {
  const words2 = read.find((question) => question.key === decision.key)?.words.find((line) => line.by === "owner" && line.event_id === decision.owner_words)?.words ?? "";
  return new RegExp(`hand[\\s-]?in\\s*(?:#|no\\.?\\s*|number\\s*)?${handIn}(?!\\d|\\.\\d)`, "i").test(words2) || version !== void 0 && namesVersion(words2, version);
}
var jsonResult = (value) => ({
  content: [{ type: "text", text: JSON.stringify(value, null, 2) }],
  structuredContent: value
});
var MAX_OWNER_WORDS_READINGS = 3;
var workResult = (markdown, answer) => ({ content: [{ type: "text", text: markdown }], structuredContent: answer });

// src/daemon/http.ts
import { timingSafeEqual } from "node:crypto";
import http from "node:http";

// src/daemon/static.ts
import { existsSync as existsSync2 } from "node:fs";
import { readFile as readFile2 } from "node:fs/promises";
import path3 from "node:path";
import { fileURLToPath } from "node:url";
var ONE_YEAR_SECONDS = 31536e3;
var CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".ico": "image/x-icon",
  ".png": "image/png",
  ".woff2": "font/woff2"
};
function findBuiltViewerDir() {
  const thisDir = path3.dirname(fileURLToPath(import.meta.url));
  const builtInBundle = path3.join(thisDir, "viewer");
  const builtNextToServer = path3.join(thisDir, "..", "viewer");
  const builtWhenRunFromSource = path3.join(thisDir, "..", "..", "dist", "viewer");
  return [builtInBundle, builtNextToServer, builtWhenRunFromSource].find((dir) => existsSync2(path3.join(dir, "index.html")));
}
async function serveViewer(response, pathname) {
  const viewerDir = findBuiltViewerDir();
  if (!viewerDir) {
    response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    response.end("The Drillmaster viewer is not built. Run `npm run build` in server/.");
    return;
  }
  const indexFile = path3.join(viewerDir, "index.html");
  const requestedFile = path3.normalize(path3.join(viewerDir, decodeURIComponent(pathname)));
  const isServableFile = requestedFile.startsWith(viewerDir + path3.sep) && existsSync2(requestedFile) && path3.extname(requestedFile) !== "";
  const servedFile = isServableFile ? requestedFile : indexFile;
  response.writeHead(200, {
    "content-type": CONTENT_TYPES[path3.extname(servedFile)] ?? "application/octet-stream",
    "cache-control": servedFile === indexFile ? "no-cache" : `public, max-age=${ONE_YEAR_SECONDS}, immutable`
  });
  response.end(await readFile2(servedFile));
}

// src/daemon/http.ts
var MAX_BODY_BYTES = 5 * 1024 * 1024;
var MAX_STOP_BODY_BYTES = 1024;
var HOOK_ROUTE = /^POST \/hooks\/([A-Za-z]+)$/;
var VIEWER_API_ROUTE = /^GET \/api\/projects\/([\w-]+)(?:\/items\/([\w-]+))?$/;
var HISTORY_ROUTE = /^GET \/api\/projects\/([\w-]+)\/history\/([\w-]+)$/;
var WORKFLOW_PAGE_ROUTE = /^GET \/api\/projects\/([\w-]+)\/workflow$/;
var DRILLMASTER_PAGE_ROUTE = /^GET \/api\/projects\/([\w-]+)\/drillmaster$/;
var CHANGES_ROUTE = /^GET \/api\/projects\/([\w-]+)\/changes$/;
var STREAM_ROUTE = /^GET \/api\/projects\/([\w-]+)\/stream$/;
var STREAM_HEARTBEAT_MS = 25e3;
var STORED_PUSH_EVERY_MS = 500;
var WORK_ITEMS_ROUTE = /^GET \/api\/projects\/([\w-]+)\/work-items(?:\/([\w-]+))?$/;
var ARTIFACT_ROUTE = /^GET \/api\/projects\/([\w-]+)\/items\/([\w-]+)\/artifacts\/([\w.-]+)$/;
async function readJsonBody(request, maxBytes = MAX_BODY_BYTES) {
  const chunks = [];
  let bodyBytes = 0;
  for await (const chunk of request) {
    bodyBytes += chunk.length;
    if (bodyBytes > maxBytes) throw new UserError("Request body too large", 413);
    chunks.push(chunk);
  }
  const bodyText = Buffer.concat(chunks).toString("utf8");
  if (bodyText.trim() === "") return {};
  try {
    const body = JSON.parse(bodyText);
    if (typeof body !== "object" || body === null || Array.isArray(body)) throw new Error();
    return body;
  } catch {
    throw new UserError("The body must be a JSON object");
  }
}
function sendJson(response, status, body) {
  response.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(body));
}
function requireProjectDir(value) {
  if (typeof value !== "string" || value.trim() === "") throw new UserError("`project` (the project directory) is required");
  return value;
}
function isoTimeOfAtParameter(at) {
  if (at === null) return void 0;
  const time = Date.parse(at);
  if (Number.isNaN(time)) throw new UserError(`\`at\` must be a date and time, like 2026-11-20T19:10:16.785Z; "${at}" isn't one.`);
  return new Date(time).toISOString();
}
var isViewerPath = (pathname) => pathname === "/" || pathname.startsWith("/assets/") || pathname.startsWith("/ui");
function openStream(app, projectId, request, response, streams) {
  response.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache", connection: "keep-alive" });
  response.write(": stream open\n\n");
  streams.add(response);
  const write = (text) => {
    if (!response.writableEnded && !response.destroyed) response.write(text);
  };
  let window;
  let storedSince = false;
  const push = () => {
    storedSince = false;
    write("event: stored\ndata: {}\n\n");
    window = setTimeout(() => {
      window = void 0;
      if (storedSince) push();
    }, STORED_PUSH_EVERY_MS);
    window.unref();
  };
  const stopListening = app.onStored((storedProject) => {
    if (storedProject !== projectId) return;
    if (window) storedSince = true;
    else push();
  });
  const heartbeat = setInterval(() => write(": still here\n\n"), STREAM_HEARTBEAT_MS);
  heartbeat.unref();
  const close = () => {
    clearInterval(heartbeat);
    clearTimeout(window);
    stopListening();
    streams.delete(response);
  };
  request.on("close", close);
  response.on("close", close);
  response.on("finish", close);
  response.on("error", close);
}
var isToken = (given, token) => {
  if (typeof given !== "string") return false;
  const a = Buffer.from(given);
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
};
function createRequestHandler(app, servedProject, streams = /* @__PURE__ */ new Set(), stop) {
  const refuseOtherProject = (projectId) => {
    if (servedProject && projectId !== servedProject) throw new UserError(`This server serves project ${servedProject}, not ${projectId}.`, 404);
  };
  const requireServedProjectDir = (value) => {
    const projectDir = requireProjectDir(value);
    const projectKey2 = app.projectKeyOf(projectDir);
    if (servedProject && projectKey2 && projectKey2 !== servedProject) throw new UserError(`This server serves project ${servedProject}, not ${projectKey2}.`, 409);
    return projectDir;
  };
  return async (request, response) => {
    try {
      const url = new URL(request.url ?? "/", "http://127.0.0.1");
      const route = `${request.method} ${url.pathname}`;
      const hookMatch = HOOK_ROUTE.exec(route);
      if (hookMatch) {
        const body = await readJsonBody(request);
        return sendJson(response, 200, await app.hook(requireServedProjectDir(body.project), hookMatch[1], body.payload));
      }
      const artifactMatch = ARTIFACT_ROUTE.exec(route);
      if (artifactMatch) {
        refuseOtherProject(artifactMatch[1]);
        const artifact = await app.artifact(artifactMatch[1], artifactMatch[2], artifactMatch[3]);
        response.writeHead(200, { "content-type": artifact.mediaType, "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'", "x-content-type-options": "nosniff" });
        return response.end(artifact.bytes);
      }
      const historyMatch = HISTORY_ROUTE.exec(route);
      if (historyMatch) {
        refuseOtherProject(historyMatch[1]);
        return sendJson(response, 200, await app.componentHistory(historyMatch[1], historyMatch[2]));
      }
      const workflowPageMatch = WORKFLOW_PAGE_ROUTE.exec(route);
      if (workflowPageMatch) {
        refuseOtherProject(workflowPageMatch[1]);
        return sendJson(response, 200, await app.workflowPage(workflowPageMatch[1], isoTimeOfAtParameter(url.searchParams.get("at"))));
      }
      const drillmasterPageMatch = DRILLMASTER_PAGE_ROUTE.exec(route);
      if (drillmasterPageMatch) {
        refuseOtherProject(drillmasterPageMatch[1]);
        return sendJson(response, 200, await app.drillmasterPage(drillmasterPageMatch[1], isoTimeOfAtParameter(url.searchParams.get("at"))));
      }
      const streamMatch = STREAM_ROUTE.exec(route);
      if (streamMatch) {
        refuseOtherProject(streamMatch[1]);
        return openStream(app, streamMatch[1], request, response, streams);
      }
      const changesMatch = CHANGES_ROUTE.exec(route);
      if (changesMatch) {
        refuseOtherProject(changesMatch[1]);
        return sendJson(response, 200, await app.changesPage(changesMatch[1], isoTimeOfAtParameter(url.searchParams.get("at"))));
      }
      const workItemsMatch = WORK_ITEMS_ROUTE.exec(route);
      if (workItemsMatch) {
        const [, projectId, workItemId] = workItemsMatch;
        refuseOtherProject(projectId);
        const at = isoTimeOfAtParameter(url.searchParams.get("at"));
        return sendJson(response, 200, workItemId ? await app.workItemPage(projectId, workItemId, at) : await app.workItemsList(projectId, at));
      }
      const viewerApiMatch = VIEWER_API_ROUTE.exec(route);
      if (viewerApiMatch) {
        const [, projectId, workItemId] = viewerApiMatch;
        refuseOtherProject(projectId);
        return sendJson(response, 200, workItemId ? await app.workItemView(projectId, workItemId) : await app.projectView(projectId));
      }
      if (url.pathname === "/stop" && stop) {
        if (request.method !== "POST") return sendJson(response, 405, { error: "Only POST /stop stops the server." });
        const body = await readJsonBody(request, MAX_STOP_BODY_BYTES);
        if (!isToken(body.token, stop.token)) return sendJson(response, 403, { error: "A stop needs the token of the server's daemon.json." });
        response.on("finish", () => stop.request());
        return sendJson(response, 202, { stopping: true });
      }
      if (request.method === "GET" && isViewerPath(url.pathname)) {
        return serveViewer(response, url.pathname.startsWith("/assets/") ? url.pathname : "/index.html");
      }
      switch (route) {
        case "GET /health":
          return sendJson(response, 200, { ok: true, name: "drillmaster", version: VERSION, pid: process.pid, project: servedProject ?? null });
        case "GET /api/served":
          return sendJson(response, 200, { project: servedProject ?? null });
        case "GET /state": {
          const projectDir = requireServedProjectDir(url.searchParams.get("project"));
          if (url.searchParams.get("idle") === "1") await app.idle();
          const events = await app.events(projectDir);
          return sendJson(response, 200, { project: projectDir, events, state: await app.state(projectDir) });
        }
        case "POST /projects/init": {
          const body = await readJsonBody(request);
          if (typeof body.drillmaster_repository !== "string" || !body.drillmaster_repository) throw new UserError("`drillmaster_repository` (the git repository that keeps the project) is required");
          const { workflow, project: project2 } = await app.init(requireServedProjectDir(body.project), body.objective, {
            url: body.drillmaster_repository,
            ...typeof body.folder === "string" ? { folder: body.folder } : {}
          }, body.define_measures ?? []);
          return sendJson(response, 201, { workflow, project: project2.key });
        }
        case "POST /projects/pin": {
          const body = await readJsonBody(request);
          return sendJson(response, 200, await app.movePin(requireServedProjectDir(body.project)));
        }
        case "GET /tools":
          return sendJson(response, 200, { tools: app.tools() });
        case "POST /tools/call": {
          const body = await readJsonBody(request);
          if (typeof body.name !== "string") throw new UserError("`name` (the tool name) is required");
          return sendJson(response, 200, await app.callTool(requireServedProjectDir(body.project), body.name, body.arguments, typeof body.tool_use_id === "string" ? body.tool_use_id : void 0));
        }
        default:
          return sendJson(response, 404, { error: `No route for ${route}` });
      }
    } catch (error) {
      if (error instanceof UserError) return sendJson(response, error.status, { error: error.message });
      console.error(error);
      return sendJson(response, 500, { error: error instanceof Error ? error.message : String(error) });
    }
  };
}
async function listen(app, port = 0, servedProject, stop) {
  const streams = /* @__PURE__ */ new Set();
  const server = http.createServer(createRequestHandler(app, servedProject, streams, stop));
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => resolve());
  });
  const boundPort = server.address().port;
  return {
    port: boundPort,
    url: `http://127.0.0.1:${boundPort}`,
    close: () => new Promise((resolve) => {
      for (const stream of streams) stream.end();
      server.close(() => resolve());
    })
  };
}

// src/daemon/main.ts
var REPOSITORY_SYNC_INTERVAL_MS = 5 * 6e4;
async function runDaemon(projectKeyOfServer, env = process.env) {
  const infoFile = projectServerInfoFile(projectKeyOfServer, env);
  await mkdir(path4.dirname(infoFile), { recursive: true });
  const running = await runningProjectServer(projectKeyOfServer, env);
  if (running) {
    console.error(`Drillmaster already serves project ${projectKeyOfServer} at ${running}.`);
    return;
  }
  let holdsClaim = false;
  const app = new Drillmaster(portsFromEnv(env), { recordRawHookPayloads: env.DRILLMASTER_RECORD === "1", repositories: repositoryOptionsFromEnv(env), mayTrim: () => holdsClaim });
  const stopToken = randomBytes(32).toString("hex");
  let stopServer;
  let stopAsked = false;
  const requestStop = () => {
    if (stopServer) void stopServer(true);
    else stopAsked = true;
  };
  const server = await listen(app, Number(env.DRILLMASTER_PORT ?? 0), projectKeyOfServer, { token: stopToken, request: requestStop });
  const ownInfo = { port: server.port, pid: process.pid, url: server.url, version: VERSION, stopToken };
  const ports = nodeClaimPorts(projectKeyOfServer);
  const outcome = await claimInfoFile(infoFile, ownInfo, ports).catch((error) => ({ failed: error instanceof Error ? error.message : String(error) }));
  if (outcome !== "won") {
    console.error(outcome === "lost" ? "Another Drillmaster server for this project started at the same time; this one stops." : `Drillmaster could not announce itself as this project's server (${outcome.failed}); this one stops.`);
    await server.close();
    return;
  }
  holdsClaim = true;
  if (env.DRILLMASTER_TEST_HOLD_AFTER_CLAIM_MS) await new Promise((resolve) => setTimeout(resolve, Number(env.DRILLMASTER_TEST_HOLD_AFTER_CLAIM_MS)));
  const syncLog = env.DRILLMASTER_TEST_SYNC_LOG;
  const noteForTest = (what) => syncLog && appendFileSync(syncLog, `${what}
`);
  const stopSyncing = app.syncRepositoriesEvery(Number(env.DRILLMASTER_SYNC_INTERVAL_MS) || REPOSITORY_SYNC_INTERVAL_MS, syncLog ? () => noteForTest("tick") : void 0);
  console.error(`Drillmaster ${VERSION} serves project ${projectKeyOfServer} at ${server.url}.`);
  let stopping = false;
  let stopWatching = () => {
  };
  stopServer = async (ownFileToRemove) => {
    if (stopping) return;
    stopping = true;
    holdsClaim = false;
    noteForTest("stop");
    stopSyncing();
    stopWatching();
    await server.close();
    await app.idle();
    if (ownFileToRemove) await removeInfoFileOf(infoFile, process.pid, ports, process.pid).catch(() => {
    });
    process.exit(0);
  };
  stopWatching = watchClaim(infoFile, process.pid, ports, nodeWatchPorts, () => {
    console.error(`${infoFile} names another Drillmaster server for this project; this one stops.`);
    void stopServer(false);
  });
  process.on("SIGINT", () => void stopServer?.(true));
  process.on("SIGTERM", () => void stopServer?.(true));
  if (stopAsked) void stopServer(true);
}

// node_modules/@modelcontextprotocol/sdk/dist/esm/server/zod-compat.js
function isZ4Schema(s) {
  const schema = s;
  return !!schema._zod;
}
function safeParse2(schema, data) {
  if (isZ4Schema(schema)) {
    const result2 = safeParse(schema, data);
    return result2;
  }
  const v3Schema = schema;
  const result = v3Schema.safeParse(data);
  return result;
}
function getObjectShape(schema) {
  if (!schema)
    return void 0;
  let rawShape;
  if (isZ4Schema(schema)) {
    const v4Schema = schema;
    rawShape = v4Schema._zod?.def?.shape;
  } else {
    const v3Schema = schema;
    rawShape = v3Schema.shape;
  }
  if (!rawShape)
    return void 0;
  if (typeof rawShape === "function") {
    try {
      return rawShape();
    } catch {
      return void 0;
    }
  }
  return rawShape;
}
function getLiteralValue(schema) {
  if (isZ4Schema(schema)) {
    const v4Schema = schema;
    const def2 = v4Schema._zod?.def;
    if (def2) {
      if (def2.value !== void 0)
        return def2.value;
      if (Array.isArray(def2.values) && def2.values.length > 0) {
        return def2.values[0];
      }
    }
  }
  const v3Schema = schema;
  const def = v3Schema._def;
  if (def) {
    if (def.value !== void 0)
      return def.value;
    if (Array.isArray(def.values) && def.values.length > 0) {
      return def.values[0];
    }
  }
  const directValue = schema.value;
  if (directValue !== void 0)
    return directValue;
  return void 0;
}

// node_modules/@modelcontextprotocol/sdk/dist/esm/types.js
var LATEST_PROTOCOL_VERSION = "2025-11-25";
var SUPPORTED_PROTOCOL_VERSIONS = [LATEST_PROTOCOL_VERSION, "2025-06-18", "2025-03-26", "2024-11-05", "2024-10-07"];
var RELATED_TASK_META_KEY = "io.modelcontextprotocol/related-task";
var JSONRPC_VERSION = "2.0";
var AssertObjectSchema = custom((v) => v !== null && (typeof v === "object" || typeof v === "function"));
var ProgressTokenSchema = union([string(), number().int()]);
var CursorSchema = string();
var TaskCreationParamsSchema = looseObject({
  /**
   * Requested duration in milliseconds to retain task from creation.
   */
  ttl: number().optional(),
  /**
   * Time in milliseconds to wait between task status requests.
   */
  pollInterval: number().optional()
});
var TaskMetadataSchema = object({
  ttl: number().optional()
});
var RelatedTaskMetadataSchema = object({
  taskId: string()
});
var RequestMetaSchema = looseObject({
  /**
   * If specified, the caller is requesting out-of-band progress notifications for this request (as represented by notifications/progress). The value of this parameter is an opaque token that will be attached to any subsequent notifications. The receiver is not obligated to provide these notifications.
   */
  progressToken: ProgressTokenSchema.optional(),
  /**
   * If specified, this request is related to the provided task.
   */
  [RELATED_TASK_META_KEY]: RelatedTaskMetadataSchema.optional()
});
var BaseRequestParamsSchema = object({
  /**
   * See [General fields: `_meta`](/specification/draft/basic/index#meta) for notes on `_meta` usage.
   */
  _meta: RequestMetaSchema.optional()
});
var TaskAugmentedRequestParamsSchema = BaseRequestParamsSchema.extend({
  /**
   * If specified, the caller is requesting task-augmented execution for this request.
   * The request will return a CreateTaskResult immediately, and the actual result can be
   * retrieved later via tasks/result.
   *
   * Task augmentation is subject to capability negotiation - receivers MUST declare support
   * for task augmentation of specific request types in their capabilities.
   */
  task: TaskMetadataSchema.optional()
});
var isTaskAugmentedRequestParams = (value) => TaskAugmentedRequestParamsSchema.safeParse(value).success;
var RequestSchema = object({
  method: string(),
  params: BaseRequestParamsSchema.loose().optional()
});
var NotificationsParamsSchema = object({
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: RequestMetaSchema.optional()
});
var NotificationSchema = object({
  method: string(),
  params: NotificationsParamsSchema.loose().optional()
});
var ResultSchema = looseObject({
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: RequestMetaSchema.optional()
});
var RequestIdSchema = union([string(), number().int()]);
var JSONRPCRequestSchema = object({
  jsonrpc: literal(JSONRPC_VERSION),
  id: RequestIdSchema,
  ...RequestSchema.shape
}).strict();
var isJSONRPCRequest = (value) => JSONRPCRequestSchema.safeParse(value).success;
var JSONRPCNotificationSchema = object({
  jsonrpc: literal(JSONRPC_VERSION),
  ...NotificationSchema.shape
}).strict();
var isJSONRPCNotification = (value) => JSONRPCNotificationSchema.safeParse(value).success;
var JSONRPCResultResponseSchema = object({
  jsonrpc: literal(JSONRPC_VERSION),
  id: RequestIdSchema,
  result: ResultSchema
}).strict();
var isJSONRPCResultResponse = (value) => JSONRPCResultResponseSchema.safeParse(value).success;
var ErrorCode;
(function(ErrorCode2) {
  ErrorCode2[ErrorCode2["ConnectionClosed"] = -32e3] = "ConnectionClosed";
  ErrorCode2[ErrorCode2["RequestTimeout"] = -32001] = "RequestTimeout";
  ErrorCode2[ErrorCode2["ParseError"] = -32700] = "ParseError";
  ErrorCode2[ErrorCode2["InvalidRequest"] = -32600] = "InvalidRequest";
  ErrorCode2[ErrorCode2["MethodNotFound"] = -32601] = "MethodNotFound";
  ErrorCode2[ErrorCode2["InvalidParams"] = -32602] = "InvalidParams";
  ErrorCode2[ErrorCode2["InternalError"] = -32603] = "InternalError";
  ErrorCode2[ErrorCode2["UrlElicitationRequired"] = -32042] = "UrlElicitationRequired";
})(ErrorCode || (ErrorCode = {}));
var JSONRPCErrorResponseSchema = object({
  jsonrpc: literal(JSONRPC_VERSION),
  id: RequestIdSchema.optional(),
  error: object({
    /**
     * The error type that occurred.
     */
    code: number().int(),
    /**
     * A short description of the error. The message SHOULD be limited to a concise single sentence.
     */
    message: string(),
    /**
     * Additional information about the error. The value of this member is defined by the sender (e.g. detailed error information, nested errors etc.).
     */
    data: unknown().optional()
  })
}).strict();
var isJSONRPCErrorResponse = (value) => JSONRPCErrorResponseSchema.safeParse(value).success;
var JSONRPCMessageSchema = union([
  JSONRPCRequestSchema,
  JSONRPCNotificationSchema,
  JSONRPCResultResponseSchema,
  JSONRPCErrorResponseSchema
]);
var JSONRPCResponseSchema = union([JSONRPCResultResponseSchema, JSONRPCErrorResponseSchema]);
var EmptyResultSchema = ResultSchema.strict();
var CancelledNotificationParamsSchema = NotificationsParamsSchema.extend({
  /**
   * The ID of the request to cancel.
   *
   * This MUST correspond to the ID of a request previously issued in the same direction.
   */
  requestId: RequestIdSchema.optional(),
  /**
   * An optional string describing the reason for the cancellation. This MAY be logged or presented to the user.
   */
  reason: string().optional()
});
var CancelledNotificationSchema = NotificationSchema.extend({
  method: literal("notifications/cancelled"),
  params: CancelledNotificationParamsSchema
});
var IconSchema = object({
  /**
   * URL or data URI for the icon.
   */
  src: string(),
  /**
   * Optional MIME type for the icon.
   */
  mimeType: string().optional(),
  /**
   * Optional array of strings that specify sizes at which the icon can be used.
   * Each string should be in WxH format (e.g., `"48x48"`, `"96x96"`) or `"any"` for scalable formats like SVG.
   *
   * If not provided, the client should assume that the icon can be used at any size.
   */
  sizes: array(string()).optional(),
  /**
   * Optional specifier for the theme this icon is designed for. `light` indicates
   * the icon is designed to be used with a light background, and `dark` indicates
   * the icon is designed to be used with a dark background.
   *
   * If not provided, the client should assume the icon can be used with any theme.
   */
  theme: _enum(["light", "dark"]).optional()
});
var IconsSchema = object({
  /**
   * Optional set of sized icons that the client can display in a user interface.
   *
   * Clients that support rendering icons MUST support at least the following MIME types:
   * - `image/png` - PNG images (safe, universal compatibility)
   * - `image/jpeg` (and `image/jpg`) - JPEG images (safe, universal compatibility)
   *
   * Clients that support rendering icons SHOULD also support:
   * - `image/svg+xml` - SVG images (scalable but requires security precautions)
   * - `image/webp` - WebP images (modern, efficient format)
   */
  icons: array(IconSchema).optional()
});
var BaseMetadataSchema = object({
  /** Intended for programmatic or logical use, but used as a display name in past specs or fallback */
  name: string(),
  /**
   * Intended for UI and end-user contexts — optimized to be human-readable and easily understood,
   * even by those unfamiliar with domain-specific terminology.
   *
   * If not provided, the name should be used for display (except for Tool,
   * where `annotations.title` should be given precedence over using `name`,
   * if present).
   */
  title: string().optional()
});
var ImplementationSchema = BaseMetadataSchema.extend({
  ...BaseMetadataSchema.shape,
  ...IconsSchema.shape,
  version: string(),
  /**
   * An optional URL of the website for this implementation.
   */
  websiteUrl: string().optional(),
  /**
   * An optional human-readable description of what this implementation does.
   *
   * This can be used by clients or servers to provide context about their purpose
   * and capabilities. For example, a server might describe the types of resources
   * or tools it provides, while a client might describe its intended use case.
   */
  description: string().optional()
});
var FormElicitationCapabilitySchema = intersection(object({
  applyDefaults: boolean().optional()
}), record(string(), unknown()));
var ElicitationCapabilitySchema = preprocess((value) => {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    if (Object.keys(value).length === 0) {
      return { form: {} };
    }
  }
  return value;
}, intersection(object({
  form: FormElicitationCapabilitySchema.optional(),
  url: AssertObjectSchema.optional()
}), record(string(), unknown()).optional()));
var ClientTasksCapabilitySchema = looseObject({
  /**
   * Present if the client supports listing tasks.
   */
  list: AssertObjectSchema.optional(),
  /**
   * Present if the client supports cancelling tasks.
   */
  cancel: AssertObjectSchema.optional(),
  /**
   * Capabilities for task creation on specific request types.
   */
  requests: looseObject({
    /**
     * Task support for sampling requests.
     */
    sampling: looseObject({
      createMessage: AssertObjectSchema.optional()
    }).optional(),
    /**
     * Task support for elicitation requests.
     */
    elicitation: looseObject({
      create: AssertObjectSchema.optional()
    }).optional()
  }).optional()
});
var ServerTasksCapabilitySchema = looseObject({
  /**
   * Present if the server supports listing tasks.
   */
  list: AssertObjectSchema.optional(),
  /**
   * Present if the server supports cancelling tasks.
   */
  cancel: AssertObjectSchema.optional(),
  /**
   * Capabilities for task creation on specific request types.
   */
  requests: looseObject({
    /**
     * Task support for tool requests.
     */
    tools: looseObject({
      call: AssertObjectSchema.optional()
    }).optional()
  }).optional()
});
var ClientCapabilitiesSchema = object({
  /**
   * Experimental, non-standard capabilities that the client supports.
   */
  experimental: record(string(), AssertObjectSchema).optional(),
  /**
   * Present if the client supports sampling from an LLM.
   */
  sampling: object({
    /**
     * Present if the client supports context inclusion via includeContext parameter.
     * If not declared, servers SHOULD only use `includeContext: "none"` (or omit it).
     */
    context: AssertObjectSchema.optional(),
    /**
     * Present if the client supports tool use via tools and toolChoice parameters.
     */
    tools: AssertObjectSchema.optional()
  }).optional(),
  /**
   * Present if the client supports eliciting user input.
   */
  elicitation: ElicitationCapabilitySchema.optional(),
  /**
   * Present if the client supports listing roots.
   */
  roots: object({
    /**
     * Whether the client supports issuing notifications for changes to the roots list.
     */
    listChanged: boolean().optional()
  }).optional(),
  /**
   * Present if the client supports task creation.
   */
  tasks: ClientTasksCapabilitySchema.optional(),
  /**
   * Extensions that the client supports. Keys are extension identifiers (vendor-prefix/extension-name).
   */
  extensions: record(string(), AssertObjectSchema).optional()
});
var InitializeRequestParamsSchema = BaseRequestParamsSchema.extend({
  /**
   * The latest version of the Model Context Protocol that the client supports. The client MAY decide to support older versions as well.
   */
  protocolVersion: string(),
  capabilities: ClientCapabilitiesSchema,
  clientInfo: ImplementationSchema
});
var InitializeRequestSchema = RequestSchema.extend({
  method: literal("initialize"),
  params: InitializeRequestParamsSchema
});
var ServerCapabilitiesSchema = object({
  /**
   * Experimental, non-standard capabilities that the server supports.
   */
  experimental: record(string(), AssertObjectSchema).optional(),
  /**
   * Present if the server supports sending log messages to the client.
   */
  logging: AssertObjectSchema.optional(),
  /**
   * Present if the server supports sending completions to the client.
   */
  completions: AssertObjectSchema.optional(),
  /**
   * Present if the server offers any prompt templates.
   */
  prompts: object({
    /**
     * Whether this server supports issuing notifications for changes to the prompt list.
     */
    listChanged: boolean().optional()
  }).optional(),
  /**
   * Present if the server offers any resources to read.
   */
  resources: object({
    /**
     * Whether this server supports clients subscribing to resource updates.
     */
    subscribe: boolean().optional(),
    /**
     * Whether this server supports issuing notifications for changes to the resource list.
     */
    listChanged: boolean().optional()
  }).optional(),
  /**
   * Present if the server offers any tools to call.
   */
  tools: object({
    /**
     * Whether this server supports issuing notifications for changes to the tool list.
     */
    listChanged: boolean().optional()
  }).optional(),
  /**
   * Present if the server supports task creation.
   */
  tasks: ServerTasksCapabilitySchema.optional(),
  /**
   * Extensions that the server supports. Keys are extension identifiers (vendor-prefix/extension-name).
   */
  extensions: record(string(), AssertObjectSchema).optional()
});
var InitializeResultSchema = ResultSchema.extend({
  /**
   * The version of the Model Context Protocol that the server wants to use. This may not match the version that the client requested. If the client cannot support this version, it MUST disconnect.
   */
  protocolVersion: string(),
  capabilities: ServerCapabilitiesSchema,
  serverInfo: ImplementationSchema,
  /**
   * Instructions describing how to use the server and its features.
   *
   * This can be used by clients to improve the LLM's understanding of available tools, resources, etc. It can be thought of like a "hint" to the model. For example, this information MAY be added to the system prompt.
   */
  instructions: string().optional()
});
var InitializedNotificationSchema = NotificationSchema.extend({
  method: literal("notifications/initialized"),
  params: NotificationsParamsSchema.optional()
});
var PingRequestSchema = RequestSchema.extend({
  method: literal("ping"),
  params: BaseRequestParamsSchema.optional()
});
var ProgressSchema = object({
  /**
   * The progress thus far. This should increase every time progress is made, even if the total is unknown.
   */
  progress: number(),
  /**
   * Total number of items to process (or total progress required), if known.
   */
  total: optional(number()),
  /**
   * An optional message describing the current progress.
   */
  message: optional(string())
});
var ProgressNotificationParamsSchema = object({
  ...NotificationsParamsSchema.shape,
  ...ProgressSchema.shape,
  /**
   * The progress token which was given in the initial request, used to associate this notification with the request that is proceeding.
   */
  progressToken: ProgressTokenSchema
});
var ProgressNotificationSchema = NotificationSchema.extend({
  method: literal("notifications/progress"),
  params: ProgressNotificationParamsSchema
});
var PaginatedRequestParamsSchema = BaseRequestParamsSchema.extend({
  /**
   * An opaque token representing the current pagination position.
   * If provided, the server should return results starting after this cursor.
   */
  cursor: CursorSchema.optional()
});
var PaginatedRequestSchema = RequestSchema.extend({
  params: PaginatedRequestParamsSchema.optional()
});
var PaginatedResultSchema = ResultSchema.extend({
  /**
   * An opaque token representing the pagination position after the last returned result.
   * If present, there may be more results available.
   */
  nextCursor: CursorSchema.optional()
});
var TaskStatusSchema = _enum(["working", "input_required", "completed", "failed", "cancelled"]);
var TaskSchema = object({
  taskId: string(),
  status: TaskStatusSchema,
  /**
   * Time in milliseconds to keep task results available after completion.
   * If null, the task has unlimited lifetime until manually cleaned up.
   */
  ttl: union([number(), _null()]),
  /**
   * ISO 8601 timestamp when the task was created.
   */
  createdAt: string(),
  /**
   * ISO 8601 timestamp when the task was last updated.
   */
  lastUpdatedAt: string(),
  pollInterval: optional(number()),
  /**
   * Optional diagnostic message for failed tasks or other status information.
   */
  statusMessage: optional(string())
});
var CreateTaskResultSchema = ResultSchema.extend({
  task: TaskSchema
});
var TaskStatusNotificationParamsSchema = NotificationsParamsSchema.merge(TaskSchema);
var TaskStatusNotificationSchema = NotificationSchema.extend({
  method: literal("notifications/tasks/status"),
  params: TaskStatusNotificationParamsSchema
});
var GetTaskRequestSchema = RequestSchema.extend({
  method: literal("tasks/get"),
  params: BaseRequestParamsSchema.extend({
    taskId: string()
  })
});
var GetTaskResultSchema = ResultSchema.merge(TaskSchema);
var GetTaskPayloadRequestSchema = RequestSchema.extend({
  method: literal("tasks/result"),
  params: BaseRequestParamsSchema.extend({
    taskId: string()
  })
});
var GetTaskPayloadResultSchema = ResultSchema.loose();
var ListTasksRequestSchema = PaginatedRequestSchema.extend({
  method: literal("tasks/list")
});
var ListTasksResultSchema = PaginatedResultSchema.extend({
  tasks: array(TaskSchema)
});
var CancelTaskRequestSchema = RequestSchema.extend({
  method: literal("tasks/cancel"),
  params: BaseRequestParamsSchema.extend({
    taskId: string()
  })
});
var CancelTaskResultSchema = ResultSchema.merge(TaskSchema);
var ResourceContentsSchema = object({
  /**
   * The URI of this resource.
   */
  uri: string(),
  /**
   * The MIME type of this resource, if known.
   */
  mimeType: optional(string()),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: record(string(), unknown()).optional()
});
var TextResourceContentsSchema = ResourceContentsSchema.extend({
  /**
   * The text of the item. This must only be set if the item can actually be represented as text (not binary data).
   */
  text: string()
});
var Base64Schema = string().refine((val) => {
  try {
    atob(val);
    return true;
  } catch {
    return false;
  }
}, { message: "Invalid Base64 string" });
var BlobResourceContentsSchema = ResourceContentsSchema.extend({
  /**
   * A base64-encoded string representing the binary data of the item.
   */
  blob: Base64Schema
});
var RoleSchema = _enum(["user", "assistant"]);
var AnnotationsSchema = object({
  /**
   * Intended audience(s) for the resource.
   */
  audience: array(RoleSchema).optional(),
  /**
   * Importance hint for the resource, from 0 (least) to 1 (most).
   */
  priority: number().min(0).max(1).optional(),
  /**
   * ISO 8601 timestamp for the most recent modification.
   */
  lastModified: iso_exports.datetime({ offset: true }).optional()
});
var ResourceSchema = object({
  ...BaseMetadataSchema.shape,
  ...IconsSchema.shape,
  /**
   * The URI of this resource.
   */
  uri: string(),
  /**
   * A description of what this resource represents.
   *
   * This can be used by clients to improve the LLM's understanding of available resources. It can be thought of like a "hint" to the model.
   */
  description: optional(string()),
  /**
   * The MIME type of this resource, if known.
   */
  mimeType: optional(string()),
  /**
   * The size of the raw resource content, in bytes (i.e., before base64 encoding or any tokenization), if known.
   *
   * This can be used by Hosts to display file sizes and estimate context window usage.
   */
  size: optional(number()),
  /**
   * Optional annotations for the client.
   */
  annotations: AnnotationsSchema.optional(),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: optional(looseObject({}))
});
var ResourceTemplateSchema = object({
  ...BaseMetadataSchema.shape,
  ...IconsSchema.shape,
  /**
   * A URI template (according to RFC 6570) that can be used to construct resource URIs.
   */
  uriTemplate: string(),
  /**
   * A description of what this template is for.
   *
   * This can be used by clients to improve the LLM's understanding of available resources. It can be thought of like a "hint" to the model.
   */
  description: optional(string()),
  /**
   * The MIME type for all resources that match this template. This should only be included if all resources matching this template have the same type.
   */
  mimeType: optional(string()),
  /**
   * Optional annotations for the client.
   */
  annotations: AnnotationsSchema.optional(),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: optional(looseObject({}))
});
var ListResourcesRequestSchema = PaginatedRequestSchema.extend({
  method: literal("resources/list")
});
var ListResourcesResultSchema = PaginatedResultSchema.extend({
  resources: array(ResourceSchema)
});
var ListResourceTemplatesRequestSchema = PaginatedRequestSchema.extend({
  method: literal("resources/templates/list")
});
var ListResourceTemplatesResultSchema = PaginatedResultSchema.extend({
  resourceTemplates: array(ResourceTemplateSchema)
});
var ResourceRequestParamsSchema = BaseRequestParamsSchema.extend({
  /**
   * The URI of the resource to read. The URI can use any protocol; it is up to the server how to interpret it.
   *
   * @format uri
   */
  uri: string()
});
var ReadResourceRequestParamsSchema = ResourceRequestParamsSchema;
var ReadResourceRequestSchema = RequestSchema.extend({
  method: literal("resources/read"),
  params: ReadResourceRequestParamsSchema
});
var ReadResourceResultSchema = ResultSchema.extend({
  contents: array(union([TextResourceContentsSchema, BlobResourceContentsSchema]))
});
var ResourceListChangedNotificationSchema = NotificationSchema.extend({
  method: literal("notifications/resources/list_changed"),
  params: NotificationsParamsSchema.optional()
});
var SubscribeRequestParamsSchema = ResourceRequestParamsSchema;
var SubscribeRequestSchema = RequestSchema.extend({
  method: literal("resources/subscribe"),
  params: SubscribeRequestParamsSchema
});
var UnsubscribeRequestParamsSchema = ResourceRequestParamsSchema;
var UnsubscribeRequestSchema = RequestSchema.extend({
  method: literal("resources/unsubscribe"),
  params: UnsubscribeRequestParamsSchema
});
var ResourceUpdatedNotificationParamsSchema = NotificationsParamsSchema.extend({
  /**
   * The URI of the resource that has been updated. This might be a sub-resource of the one that the client actually subscribed to.
   */
  uri: string()
});
var ResourceUpdatedNotificationSchema = NotificationSchema.extend({
  method: literal("notifications/resources/updated"),
  params: ResourceUpdatedNotificationParamsSchema
});
var PromptArgumentSchema = object({
  /**
   * The name of the argument.
   */
  name: string(),
  /**
   * A human-readable description of the argument.
   */
  description: optional(string()),
  /**
   * Whether this argument must be provided.
   */
  required: optional(boolean())
});
var PromptSchema = object({
  ...BaseMetadataSchema.shape,
  ...IconsSchema.shape,
  /**
   * An optional description of what this prompt provides
   */
  description: optional(string()),
  /**
   * A list of arguments to use for templating the prompt.
   */
  arguments: optional(array(PromptArgumentSchema)),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: optional(looseObject({}))
});
var ListPromptsRequestSchema = PaginatedRequestSchema.extend({
  method: literal("prompts/list")
});
var ListPromptsResultSchema = PaginatedResultSchema.extend({
  prompts: array(PromptSchema)
});
var GetPromptRequestParamsSchema = BaseRequestParamsSchema.extend({
  /**
   * The name of the prompt or prompt template.
   */
  name: string(),
  /**
   * Arguments to use for templating the prompt.
   */
  arguments: record(string(), string()).optional()
});
var GetPromptRequestSchema = RequestSchema.extend({
  method: literal("prompts/get"),
  params: GetPromptRequestParamsSchema
});
var TextContentSchema = object({
  type: literal("text"),
  /**
   * The text content of the message.
   */
  text: string(),
  /**
   * Optional annotations for the client.
   */
  annotations: AnnotationsSchema.optional(),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: record(string(), unknown()).optional()
});
var ImageContentSchema = object({
  type: literal("image"),
  /**
   * The base64-encoded image data.
   */
  data: Base64Schema,
  /**
   * The MIME type of the image. Different providers may support different image types.
   */
  mimeType: string(),
  /**
   * Optional annotations for the client.
   */
  annotations: AnnotationsSchema.optional(),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: record(string(), unknown()).optional()
});
var AudioContentSchema = object({
  type: literal("audio"),
  /**
   * The base64-encoded audio data.
   */
  data: Base64Schema,
  /**
   * The MIME type of the audio. Different providers may support different audio types.
   */
  mimeType: string(),
  /**
   * Optional annotations for the client.
   */
  annotations: AnnotationsSchema.optional(),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: record(string(), unknown()).optional()
});
var ToolUseContentSchema = object({
  type: literal("tool_use"),
  /**
   * The name of the tool to invoke.
   * Must match a tool name from the request's tools array.
   */
  name: string(),
  /**
   * Unique identifier for this tool call.
   * Used to correlate with ToolResultContent in subsequent messages.
   */
  id: string(),
  /**
   * Arguments to pass to the tool.
   * Must conform to the tool's inputSchema.
   */
  input: record(string(), unknown()),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: record(string(), unknown()).optional()
});
var EmbeddedResourceSchema = object({
  type: literal("resource"),
  resource: union([TextResourceContentsSchema, BlobResourceContentsSchema]),
  /**
   * Optional annotations for the client.
   */
  annotations: AnnotationsSchema.optional(),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: record(string(), unknown()).optional()
});
var ResourceLinkSchema = ResourceSchema.extend({
  type: literal("resource_link")
});
var ContentBlockSchema = union([
  TextContentSchema,
  ImageContentSchema,
  AudioContentSchema,
  ResourceLinkSchema,
  EmbeddedResourceSchema
]);
var PromptMessageSchema = object({
  role: RoleSchema,
  content: ContentBlockSchema
});
var GetPromptResultSchema = ResultSchema.extend({
  /**
   * An optional description for the prompt.
   */
  description: string().optional(),
  messages: array(PromptMessageSchema)
});
var PromptListChangedNotificationSchema = NotificationSchema.extend({
  method: literal("notifications/prompts/list_changed"),
  params: NotificationsParamsSchema.optional()
});
var ToolAnnotationsSchema = object({
  /**
   * A human-readable title for the tool.
   */
  title: string().optional(),
  /**
   * If true, the tool does not modify its environment.
   *
   * Default: false
   */
  readOnlyHint: boolean().optional(),
  /**
   * If true, the tool may perform destructive updates to its environment.
   * If false, the tool performs only additive updates.
   *
   * (This property is meaningful only when `readOnlyHint == false`)
   *
   * Default: true
   */
  destructiveHint: boolean().optional(),
  /**
   * If true, calling the tool repeatedly with the same arguments
   * will have no additional effect on the its environment.
   *
   * (This property is meaningful only when `readOnlyHint == false`)
   *
   * Default: false
   */
  idempotentHint: boolean().optional(),
  /**
   * If true, this tool may interact with an "open world" of external
   * entities. If false, the tool's domain of interaction is closed.
   * For example, the world of a web search tool is open, whereas that
   * of a memory tool is not.
   *
   * Default: true
   */
  openWorldHint: boolean().optional()
});
var ToolExecutionSchema = object({
  /**
   * Indicates the tool's preference for task-augmented execution.
   * - "required": Clients MUST invoke the tool as a task
   * - "optional": Clients MAY invoke the tool as a task or normal request
   * - "forbidden": Clients MUST NOT attempt to invoke the tool as a task
   *
   * If not present, defaults to "forbidden".
   */
  taskSupport: _enum(["required", "optional", "forbidden"]).optional()
});
var ToolSchema = object({
  ...BaseMetadataSchema.shape,
  ...IconsSchema.shape,
  /**
   * A human-readable description of the tool.
   */
  description: string().optional(),
  /**
   * A JSON Schema 2020-12 object defining the expected parameters for the tool.
   * Must have type: 'object' at the root level per MCP spec.
   */
  inputSchema: object({
    type: literal("object"),
    properties: record(string(), AssertObjectSchema).optional(),
    required: array(string()).optional()
  }).catchall(unknown()),
  /**
   * An optional JSON Schema 2020-12 object defining the structure of the tool's output
   * returned in the structuredContent field of a CallToolResult.
   * Must have type: 'object' at the root level per MCP spec.
   */
  outputSchema: object({
    type: literal("object"),
    properties: record(string(), AssertObjectSchema).optional(),
    required: array(string()).optional()
  }).catchall(unknown()).optional(),
  /**
   * Optional additional tool information.
   */
  annotations: ToolAnnotationsSchema.optional(),
  /**
   * Execution-related properties for this tool.
   */
  execution: ToolExecutionSchema.optional(),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: record(string(), unknown()).optional()
});
var ListToolsRequestSchema = PaginatedRequestSchema.extend({
  method: literal("tools/list")
});
var ListToolsResultSchema = PaginatedResultSchema.extend({
  tools: array(ToolSchema)
});
var CallToolResultSchema = ResultSchema.extend({
  /**
   * A list of content objects that represent the result of the tool call.
   *
   * If the Tool does not define an outputSchema, this field MUST be present in the result.
   * For backwards compatibility, this field is always present, but it may be empty.
   */
  content: array(ContentBlockSchema).default([]),
  /**
   * An object containing structured tool output.
   *
   * If the Tool defines an outputSchema, this field MUST be present in the result, and contain a JSON object that matches the schema.
   */
  structuredContent: record(string(), unknown()).optional(),
  /**
   * Whether the tool call ended in an error.
   *
   * If not set, this is assumed to be false (the call was successful).
   *
   * Any errors that originate from the tool SHOULD be reported inside the result
   * object, with `isError` set to true, _not_ as an MCP protocol-level error
   * response. Otherwise, the LLM would not be able to see that an error occurred
   * and self-correct.
   *
   * However, any errors in _finding_ the tool, an error indicating that the
   * server does not support tool calls, or any other exceptional conditions,
   * should be reported as an MCP error response.
   */
  isError: boolean().optional()
});
var CompatibilityCallToolResultSchema = CallToolResultSchema.or(ResultSchema.extend({
  toolResult: unknown()
}));
var CallToolRequestParamsSchema = TaskAugmentedRequestParamsSchema.extend({
  /**
   * The name of the tool to call.
   */
  name: string(),
  /**
   * Arguments to pass to the tool.
   */
  arguments: record(string(), unknown()).optional()
});
var CallToolRequestSchema = RequestSchema.extend({
  method: literal("tools/call"),
  params: CallToolRequestParamsSchema
});
var ToolListChangedNotificationSchema = NotificationSchema.extend({
  method: literal("notifications/tools/list_changed"),
  params: NotificationsParamsSchema.optional()
});
var ListChangedOptionsBaseSchema = object({
  /**
   * If true, the list will be refreshed automatically when a list changed notification is received.
   * The callback will be called with the updated list.
   *
   * If false, the callback will be called with null items, allowing manual refresh.
   *
   * @default true
   */
  autoRefresh: boolean().default(true),
  /**
   * Debounce time in milliseconds for list changed notification processing.
   *
   * Multiple notifications received within this timeframe will only trigger one refresh.
   * Set to 0 to disable debouncing.
   *
   * @default 300
   */
  debounceMs: number().int().nonnegative().default(300)
});
var LoggingLevelSchema = _enum(["debug", "info", "notice", "warning", "error", "critical", "alert", "emergency"]);
var SetLevelRequestParamsSchema = BaseRequestParamsSchema.extend({
  /**
   * The level of logging that the client wants to receive from the server. The server should send all logs at this level and higher (i.e., more severe) to the client as notifications/logging/message.
   */
  level: LoggingLevelSchema
});
var SetLevelRequestSchema = RequestSchema.extend({
  method: literal("logging/setLevel"),
  params: SetLevelRequestParamsSchema
});
var LoggingMessageNotificationParamsSchema = NotificationsParamsSchema.extend({
  /**
   * The severity of this log message.
   */
  level: LoggingLevelSchema,
  /**
   * An optional name of the logger issuing this message.
   */
  logger: string().optional(),
  /**
   * The data to be logged, such as a string message or an object. Any JSON serializable type is allowed here.
   */
  data: unknown()
});
var LoggingMessageNotificationSchema = NotificationSchema.extend({
  method: literal("notifications/message"),
  params: LoggingMessageNotificationParamsSchema
});
var ModelHintSchema = object({
  /**
   * A hint for a model name.
   */
  name: string().optional()
});
var ModelPreferencesSchema = object({
  /**
   * Optional hints to use for model selection.
   */
  hints: array(ModelHintSchema).optional(),
  /**
   * How much to prioritize cost when selecting a model.
   */
  costPriority: number().min(0).max(1).optional(),
  /**
   * How much to prioritize sampling speed (latency) when selecting a model.
   */
  speedPriority: number().min(0).max(1).optional(),
  /**
   * How much to prioritize intelligence and capabilities when selecting a model.
   */
  intelligencePriority: number().min(0).max(1).optional()
});
var ToolChoiceSchema = object({
  /**
   * Controls when tools are used:
   * - "auto": Model decides whether to use tools (default)
   * - "required": Model MUST use at least one tool before completing
   * - "none": Model MUST NOT use any tools
   */
  mode: _enum(["auto", "required", "none"]).optional()
});
var ToolResultContentSchema = object({
  type: literal("tool_result"),
  toolUseId: string().describe("The unique identifier for the corresponding tool call."),
  content: array(ContentBlockSchema).default([]),
  structuredContent: object({}).loose().optional(),
  isError: boolean().optional(),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: record(string(), unknown()).optional()
});
var SamplingContentSchema = discriminatedUnion("type", [TextContentSchema, ImageContentSchema, AudioContentSchema]);
var SamplingMessageContentBlockSchema = discriminatedUnion("type", [
  TextContentSchema,
  ImageContentSchema,
  AudioContentSchema,
  ToolUseContentSchema,
  ToolResultContentSchema
]);
var SamplingMessageSchema = object({
  role: RoleSchema,
  content: union([SamplingMessageContentBlockSchema, array(SamplingMessageContentBlockSchema)]),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: record(string(), unknown()).optional()
});
var CreateMessageRequestParamsSchema = TaskAugmentedRequestParamsSchema.extend({
  messages: array(SamplingMessageSchema),
  /**
   * The server's preferences for which model to select. The client MAY modify or omit this request.
   */
  modelPreferences: ModelPreferencesSchema.optional(),
  /**
   * An optional system prompt the server wants to use for sampling. The client MAY modify or omit this prompt.
   */
  systemPrompt: string().optional(),
  /**
   * A request to include context from one or more MCP servers (including the caller), to be attached to the prompt.
   * The client MAY ignore this request.
   *
   * Default is "none". Values "thisServer" and "allServers" are soft-deprecated. Servers SHOULD only use these values if the client
   * declares ClientCapabilities.sampling.context. These values may be removed in future spec releases.
   */
  includeContext: _enum(["none", "thisServer", "allServers"]).optional(),
  temperature: number().optional(),
  /**
   * The requested maximum number of tokens to sample (to prevent runaway completions).
   *
   * The client MAY choose to sample fewer tokens than the requested maximum.
   */
  maxTokens: number().int(),
  stopSequences: array(string()).optional(),
  /**
   * Optional metadata to pass through to the LLM provider. The format of this metadata is provider-specific.
   */
  metadata: AssertObjectSchema.optional(),
  /**
   * Tools that the model may use during generation.
   * The client MUST return an error if this field is provided but ClientCapabilities.sampling.tools is not declared.
   */
  tools: array(ToolSchema).optional(),
  /**
   * Controls how the model uses tools.
   * The client MUST return an error if this field is provided but ClientCapabilities.sampling.tools is not declared.
   * Default is `{ mode: "auto" }`.
   */
  toolChoice: ToolChoiceSchema.optional()
});
var CreateMessageRequestSchema = RequestSchema.extend({
  method: literal("sampling/createMessage"),
  params: CreateMessageRequestParamsSchema
});
var CreateMessageResultSchema = ResultSchema.extend({
  /**
   * The name of the model that generated the message.
   */
  model: string(),
  /**
   * The reason why sampling stopped, if known.
   *
   * Standard values:
   * - "endTurn": Natural end of the assistant's turn
   * - "stopSequence": A stop sequence was encountered
   * - "maxTokens": Maximum token limit was reached
   *
   * This field is an open string to allow for provider-specific stop reasons.
   */
  stopReason: optional(_enum(["endTurn", "stopSequence", "maxTokens"]).or(string())),
  role: RoleSchema,
  /**
   * Response content. Single content block (text, image, or audio).
   */
  content: SamplingContentSchema
});
var CreateMessageResultWithToolsSchema = ResultSchema.extend({
  /**
   * The name of the model that generated the message.
   */
  model: string(),
  /**
   * The reason why sampling stopped, if known.
   *
   * Standard values:
   * - "endTurn": Natural end of the assistant's turn
   * - "stopSequence": A stop sequence was encountered
   * - "maxTokens": Maximum token limit was reached
   * - "toolUse": The model wants to use one or more tools
   *
   * This field is an open string to allow for provider-specific stop reasons.
   */
  stopReason: optional(_enum(["endTurn", "stopSequence", "maxTokens", "toolUse"]).or(string())),
  role: RoleSchema,
  /**
   * Response content. May be a single block or array. May include ToolUseContent if stopReason is "toolUse".
   */
  content: union([SamplingMessageContentBlockSchema, array(SamplingMessageContentBlockSchema)])
});
var BooleanSchemaSchema = object({
  type: literal("boolean"),
  title: string().optional(),
  description: string().optional(),
  default: boolean().optional()
});
var StringSchemaSchema = object({
  type: literal("string"),
  title: string().optional(),
  description: string().optional(),
  minLength: number().optional(),
  maxLength: number().optional(),
  format: _enum(["email", "uri", "date", "date-time"]).optional(),
  default: string().optional()
});
var NumberSchemaSchema = object({
  type: _enum(["number", "integer"]),
  title: string().optional(),
  description: string().optional(),
  minimum: number().optional(),
  maximum: number().optional(),
  default: number().optional()
});
var UntitledSingleSelectEnumSchemaSchema = object({
  type: literal("string"),
  title: string().optional(),
  description: string().optional(),
  enum: array(string()),
  default: string().optional()
});
var TitledSingleSelectEnumSchemaSchema = object({
  type: literal("string"),
  title: string().optional(),
  description: string().optional(),
  oneOf: array(object({
    const: string(),
    title: string()
  })),
  default: string().optional()
});
var LegacyTitledEnumSchemaSchema = object({
  type: literal("string"),
  title: string().optional(),
  description: string().optional(),
  enum: array(string()),
  enumNames: array(string()).optional(),
  default: string().optional()
});
var SingleSelectEnumSchemaSchema = union([UntitledSingleSelectEnumSchemaSchema, TitledSingleSelectEnumSchemaSchema]);
var UntitledMultiSelectEnumSchemaSchema = object({
  type: literal("array"),
  title: string().optional(),
  description: string().optional(),
  minItems: number().optional(),
  maxItems: number().optional(),
  items: object({
    type: literal("string"),
    enum: array(string())
  }),
  default: array(string()).optional()
});
var TitledMultiSelectEnumSchemaSchema = object({
  type: literal("array"),
  title: string().optional(),
  description: string().optional(),
  minItems: number().optional(),
  maxItems: number().optional(),
  items: object({
    anyOf: array(object({
      const: string(),
      title: string()
    }))
  }),
  default: array(string()).optional()
});
var MultiSelectEnumSchemaSchema = union([UntitledMultiSelectEnumSchemaSchema, TitledMultiSelectEnumSchemaSchema]);
var EnumSchemaSchema = union([LegacyTitledEnumSchemaSchema, SingleSelectEnumSchemaSchema, MultiSelectEnumSchemaSchema]);
var PrimitiveSchemaDefinitionSchema = union([EnumSchemaSchema, BooleanSchemaSchema, StringSchemaSchema, NumberSchemaSchema]);
var ElicitRequestFormParamsSchema = TaskAugmentedRequestParamsSchema.extend({
  /**
   * The elicitation mode.
   *
   * Optional for backward compatibility. Clients MUST treat missing mode as "form".
   */
  mode: literal("form").optional(),
  /**
   * The message to present to the user describing what information is being requested.
   */
  message: string(),
  /**
   * A restricted subset of JSON Schema.
   * Only top-level properties are allowed, without nesting.
   */
  requestedSchema: object({
    type: literal("object"),
    properties: record(string(), PrimitiveSchemaDefinitionSchema),
    required: array(string()).optional()
  })
});
var ElicitRequestURLParamsSchema = TaskAugmentedRequestParamsSchema.extend({
  /**
   * The elicitation mode.
   */
  mode: literal("url"),
  /**
   * The message to present to the user explaining why the interaction is needed.
   */
  message: string(),
  /**
   * The ID of the elicitation, which must be unique within the context of the server.
   * The client MUST treat this ID as an opaque value.
   */
  elicitationId: string(),
  /**
   * The URL that the user should navigate to.
   */
  url: string().url()
});
var ElicitRequestParamsSchema = union([ElicitRequestFormParamsSchema, ElicitRequestURLParamsSchema]);
var ElicitRequestSchema = RequestSchema.extend({
  method: literal("elicitation/create"),
  params: ElicitRequestParamsSchema
});
var ElicitationCompleteNotificationParamsSchema = NotificationsParamsSchema.extend({
  /**
   * The ID of the elicitation that completed.
   */
  elicitationId: string()
});
var ElicitationCompleteNotificationSchema = NotificationSchema.extend({
  method: literal("notifications/elicitation/complete"),
  params: ElicitationCompleteNotificationParamsSchema
});
var ElicitResultSchema = ResultSchema.extend({
  /**
   * The user action in response to the elicitation.
   * - "accept": User submitted the form/confirmed the action
   * - "decline": User explicitly decline the action
   * - "cancel": User dismissed without making an explicit choice
   */
  action: _enum(["accept", "decline", "cancel"]),
  /**
   * The submitted form data, only present when action is "accept".
   * Contains values matching the requested schema.
   * Per MCP spec, content is "typically omitted" for decline/cancel actions.
   * We normalize null to undefined for leniency while maintaining type compatibility.
   */
  content: preprocess((val) => val === null ? void 0 : val, record(string(), union([string(), number(), boolean(), array(string())])).optional())
});
var ResourceTemplateReferenceSchema = object({
  type: literal("ref/resource"),
  /**
   * The URI or URI template of the resource.
   */
  uri: string()
});
var PromptReferenceSchema = object({
  type: literal("ref/prompt"),
  /**
   * The name of the prompt or prompt template
   */
  name: string()
});
var CompleteRequestParamsSchema = BaseRequestParamsSchema.extend({
  ref: union([PromptReferenceSchema, ResourceTemplateReferenceSchema]),
  /**
   * The argument's information
   */
  argument: object({
    /**
     * The name of the argument
     */
    name: string(),
    /**
     * The value of the argument to use for completion matching.
     */
    value: string()
  }),
  context: object({
    /**
     * Previously-resolved variables in a URI template or prompt.
     */
    arguments: record(string(), string()).optional()
  }).optional()
});
var CompleteRequestSchema = RequestSchema.extend({
  method: literal("completion/complete"),
  params: CompleteRequestParamsSchema
});
var CompleteResultSchema = ResultSchema.extend({
  completion: looseObject({
    /**
     * An array of completion values. Must not exceed 100 items.
     */
    values: array(string()).max(100),
    /**
     * The total number of completion options available. This can exceed the number of values actually sent in the response.
     */
    total: optional(number().int()),
    /**
     * Indicates whether there are additional completion options beyond those provided in the current response, even if the exact total is unknown.
     */
    hasMore: optional(boolean())
  })
});
var RootSchema = object({
  /**
   * The URI identifying the root. This *must* start with file:// for now.
   */
  uri: string().startsWith("file://"),
  /**
   * An optional name for the root.
   */
  name: string().optional(),
  /**
   * See [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/47339c03c143bb4ec01a26e721a1b8fe66634ebe/docs/specification/draft/basic/index.mdx#general-fields)
   * for notes on _meta usage.
   */
  _meta: record(string(), unknown()).optional()
});
var ListRootsRequestSchema = RequestSchema.extend({
  method: literal("roots/list"),
  params: BaseRequestParamsSchema.optional()
});
var ListRootsResultSchema = ResultSchema.extend({
  roots: array(RootSchema)
});
var RootsListChangedNotificationSchema = NotificationSchema.extend({
  method: literal("notifications/roots/list_changed"),
  params: NotificationsParamsSchema.optional()
});
var ClientRequestSchema = union([
  PingRequestSchema,
  InitializeRequestSchema,
  CompleteRequestSchema,
  SetLevelRequestSchema,
  GetPromptRequestSchema,
  ListPromptsRequestSchema,
  ListResourcesRequestSchema,
  ListResourceTemplatesRequestSchema,
  ReadResourceRequestSchema,
  SubscribeRequestSchema,
  UnsubscribeRequestSchema,
  CallToolRequestSchema,
  ListToolsRequestSchema,
  GetTaskRequestSchema,
  GetTaskPayloadRequestSchema,
  ListTasksRequestSchema,
  CancelTaskRequestSchema
]);
var ClientNotificationSchema = union([
  CancelledNotificationSchema,
  ProgressNotificationSchema,
  InitializedNotificationSchema,
  RootsListChangedNotificationSchema,
  TaskStatusNotificationSchema
]);
var ClientResultSchema = union([
  EmptyResultSchema,
  CreateMessageResultSchema,
  CreateMessageResultWithToolsSchema,
  ElicitResultSchema,
  ListRootsResultSchema,
  GetTaskResultSchema,
  ListTasksResultSchema,
  CreateTaskResultSchema
]);
var ServerRequestSchema = union([
  PingRequestSchema,
  CreateMessageRequestSchema,
  ElicitRequestSchema,
  ListRootsRequestSchema,
  GetTaskRequestSchema,
  GetTaskPayloadRequestSchema,
  ListTasksRequestSchema,
  CancelTaskRequestSchema
]);
var ServerNotificationSchema = union([
  CancelledNotificationSchema,
  ProgressNotificationSchema,
  LoggingMessageNotificationSchema,
  ResourceUpdatedNotificationSchema,
  ResourceListChangedNotificationSchema,
  ToolListChangedNotificationSchema,
  PromptListChangedNotificationSchema,
  TaskStatusNotificationSchema,
  ElicitationCompleteNotificationSchema
]);
var ServerResultSchema = union([
  EmptyResultSchema,
  InitializeResultSchema,
  CompleteResultSchema,
  GetPromptResultSchema,
  ListPromptsResultSchema,
  ListResourcesResultSchema,
  ListResourceTemplatesResultSchema,
  ReadResourceResultSchema,
  CallToolResultSchema,
  ListToolsResultSchema,
  GetTaskResultSchema,
  ListTasksResultSchema,
  CreateTaskResultSchema
]);
var McpError = class _McpError extends Error {
  constructor(code, message, data) {
    super(`MCP error ${code}: ${message}`);
    this.code = code;
    this.data = data;
    this.name = "McpError";
  }
  /**
   * Factory method to create the appropriate error type based on the error code and data
   */
  static fromError(code, message, data) {
    if (code === ErrorCode.UrlElicitationRequired && data) {
      const errorData = data;
      if (errorData.elicitations) {
        return new UrlElicitationRequiredError(errorData.elicitations, message);
      }
    }
    return new _McpError(code, message, data);
  }
};
var UrlElicitationRequiredError = class extends McpError {
  constructor(elicitations, message = `URL elicitation${elicitations.length > 1 ? "s" : ""} required`) {
    super(ErrorCode.UrlElicitationRequired, message, {
      elicitations
    });
  }
  get elicitations() {
    return this.data?.elicitations ?? [];
  }
};

// node_modules/@modelcontextprotocol/sdk/dist/esm/experimental/tasks/interfaces.js
function isTerminal(status) {
  return status === "completed" || status === "failed" || status === "cancelled";
}

// node_modules/zod-to-json-schema/dist/esm/parsers/string.js
var ALPHA_NUMERIC = new Set("ABCDEFGHIJKLMNOPQRSTUVXYZabcdefghijklmnopqrstuvxyz0123456789");

// node_modules/@modelcontextprotocol/sdk/dist/esm/server/zod-json-schema-compat.js
function getMethodLiteral(schema) {
  const shape = getObjectShape(schema);
  const methodSchema = shape?.method;
  if (!methodSchema) {
    throw new Error("Schema is missing a method literal");
  }
  const value = getLiteralValue(methodSchema);
  if (typeof value !== "string") {
    throw new Error("Schema method literal must be a string");
  }
  return value;
}
function parseWithCompat(schema, data) {
  const result = safeParse2(schema, data);
  if (!result.success) {
    throw result.error;
  }
  return result.data;
}

// node_modules/@modelcontextprotocol/sdk/dist/esm/shared/protocol.js
var DEFAULT_REQUEST_TIMEOUT_MSEC = 6e4;
var Protocol = class {
  constructor(_options) {
    this._options = _options;
    this._requestMessageId = 0;
    this._requestHandlers = /* @__PURE__ */ new Map();
    this._requestHandlerAbortControllers = /* @__PURE__ */ new Map();
    this._notificationHandlers = /* @__PURE__ */ new Map();
    this._responseHandlers = /* @__PURE__ */ new Map();
    this._progressHandlers = /* @__PURE__ */ new Map();
    this._timeoutInfo = /* @__PURE__ */ new Map();
    this._pendingDebouncedNotifications = /* @__PURE__ */ new Set();
    this._taskProgressTokens = /* @__PURE__ */ new Map();
    this._requestResolvers = /* @__PURE__ */ new Map();
    this.setNotificationHandler(CancelledNotificationSchema, (notification) => {
      this._oncancel(notification);
    });
    this.setNotificationHandler(ProgressNotificationSchema, (notification) => {
      this._onprogress(notification);
    });
    this.setRequestHandler(
      PingRequestSchema,
      // Automatic pong by default.
      (_request) => ({})
    );
    this._taskStore = _options?.taskStore;
    this._taskMessageQueue = _options?.taskMessageQueue;
    if (this._taskStore) {
      this.setRequestHandler(GetTaskRequestSchema, async (request, extra) => {
        const task = await this._taskStore.getTask(request.params.taskId, extra.sessionId);
        if (!task) {
          throw new McpError(ErrorCode.InvalidParams, "Failed to retrieve task: Task not found");
        }
        return {
          ...task
        };
      });
      this.setRequestHandler(GetTaskPayloadRequestSchema, async (request, extra) => {
        const handleTaskResult = async () => {
          const taskId = request.params.taskId;
          if (!await this._taskStore.getTask(taskId, extra.sessionId)) {
            throw new McpError(ErrorCode.InvalidParams, `Task not found: ${taskId}`);
          }
          if (this._taskMessageQueue) {
            let queuedMessage;
            while (queuedMessage = await this._taskMessageQueue.dequeue(taskId, extra.sessionId)) {
              if (queuedMessage.type === "response" || queuedMessage.type === "error") {
                const message = queuedMessage.message;
                const requestId = message.id;
                const resolver = this._requestResolvers.get(requestId);
                if (resolver) {
                  this._requestResolvers.delete(requestId);
                  if (queuedMessage.type === "response") {
                    resolver(message);
                  } else {
                    const errorMessage = message;
                    const error = new McpError(errorMessage.error.code, errorMessage.error.message, errorMessage.error.data);
                    resolver(error);
                  }
                } else {
                  const messageType = queuedMessage.type === "response" ? "Response" : "Error";
                  this._onerror(new Error(`${messageType} handler missing for request ${requestId}`));
                }
                continue;
              }
              await this._transport?.send(queuedMessage.message, { relatedRequestId: extra.requestId });
            }
          }
          const task = await this._taskStore.getTask(taskId, extra.sessionId);
          if (!task) {
            throw new McpError(ErrorCode.InvalidParams, `Task not found: ${taskId}`);
          }
          if (!isTerminal(task.status)) {
            await this._waitForTaskUpdate(taskId, extra.signal, extra.sessionId);
            return await handleTaskResult();
          }
          if (isTerminal(task.status)) {
            const result = await this._taskStore.getTaskResult(taskId, extra.sessionId);
            this._clearTaskQueue(taskId, extra.sessionId);
            return {
              ...result,
              _meta: {
                ...result._meta,
                [RELATED_TASK_META_KEY]: {
                  taskId
                }
              }
            };
          }
          return await handleTaskResult();
        };
        return await handleTaskResult();
      });
      this.setRequestHandler(ListTasksRequestSchema, async (request, extra) => {
        try {
          const { tasks, nextCursor } = await this._taskStore.listTasks(request.params?.cursor, extra.sessionId);
          return {
            tasks,
            nextCursor,
            _meta: {}
          };
        } catch (error) {
          throw new McpError(ErrorCode.InvalidParams, `Failed to list tasks: ${error instanceof Error ? error.message : String(error)}`);
        }
      });
      this.setRequestHandler(CancelTaskRequestSchema, async (request, extra) => {
        try {
          const task = await this._taskStore.getTask(request.params.taskId, extra.sessionId);
          if (!task) {
            throw new McpError(ErrorCode.InvalidParams, `Task not found: ${request.params.taskId}`);
          }
          if (isTerminal(task.status)) {
            throw new McpError(ErrorCode.InvalidParams, `Cannot cancel task in terminal status: ${task.status}`);
          }
          await this._taskStore.updateTaskStatus(request.params.taskId, "cancelled", "Client cancelled task execution.", extra.sessionId);
          this._clearTaskQueue(request.params.taskId, extra.sessionId);
          const cancelledTask = await this._taskStore.getTask(request.params.taskId, extra.sessionId);
          if (!cancelledTask) {
            throw new McpError(ErrorCode.InvalidParams, `Task not found after cancellation: ${request.params.taskId}`);
          }
          return {
            _meta: {},
            ...cancelledTask
          };
        } catch (error) {
          if (error instanceof McpError) {
            throw error;
          }
          throw new McpError(ErrorCode.InvalidRequest, `Failed to cancel task: ${error instanceof Error ? error.message : String(error)}`);
        }
      });
    }
  }
  async _oncancel(notification) {
    if (!notification.params.requestId) {
      return;
    }
    const controller = this._requestHandlerAbortControllers.get(notification.params.requestId);
    controller?.abort(notification.params.reason);
  }
  _setupTimeout(messageId, timeout, maxTotalTimeout, onTimeout, resetTimeoutOnProgress = false) {
    this._timeoutInfo.set(messageId, {
      timeoutId: setTimeout(onTimeout, timeout),
      startTime: Date.now(),
      timeout,
      maxTotalTimeout,
      resetTimeoutOnProgress,
      onTimeout
    });
  }
  _resetTimeout(messageId) {
    const info = this._timeoutInfo.get(messageId);
    if (!info)
      return false;
    const totalElapsed = Date.now() - info.startTime;
    if (info.maxTotalTimeout && totalElapsed >= info.maxTotalTimeout) {
      this._timeoutInfo.delete(messageId);
      throw McpError.fromError(ErrorCode.RequestTimeout, "Maximum total timeout exceeded", {
        maxTotalTimeout: info.maxTotalTimeout,
        totalElapsed
      });
    }
    clearTimeout(info.timeoutId);
    info.timeoutId = setTimeout(info.onTimeout, info.timeout);
    return true;
  }
  _cleanupTimeout(messageId) {
    const info = this._timeoutInfo.get(messageId);
    if (info) {
      clearTimeout(info.timeoutId);
      this._timeoutInfo.delete(messageId);
    }
  }
  /**
   * Attaches to the given transport, starts it, and starts listening for messages.
   *
   * The Protocol object assumes ownership of the Transport, replacing any callbacks that have already been set, and expects that it is the only user of the Transport instance going forward.
   */
  async connect(transport) {
    if (this._transport) {
      throw new Error("Already connected to a transport. Call close() before connecting to a new transport, or use a separate Protocol instance per connection.");
    }
    this._transport = transport;
    const _onclose = this.transport?.onclose;
    this._transport.onclose = () => {
      _onclose?.();
      this._onclose();
    };
    const _onerror = this.transport?.onerror;
    this._transport.onerror = (error) => {
      _onerror?.(error);
      this._onerror(error);
    };
    const _onmessage = this._transport?.onmessage;
    this._transport.onmessage = (message, extra) => {
      _onmessage?.(message, extra);
      if (isJSONRPCResultResponse(message) || isJSONRPCErrorResponse(message)) {
        this._onresponse(message);
      } else if (isJSONRPCRequest(message)) {
        this._onrequest(message, extra);
      } else if (isJSONRPCNotification(message)) {
        this._onnotification(message);
      } else {
        this._onerror(new Error(`Unknown message type: ${JSON.stringify(message)}`));
      }
    };
    await this._transport.start();
  }
  _onclose() {
    const responseHandlers = this._responseHandlers;
    this._responseHandlers = /* @__PURE__ */ new Map();
    this._progressHandlers.clear();
    this._taskProgressTokens.clear();
    this._pendingDebouncedNotifications.clear();
    for (const info of this._timeoutInfo.values()) {
      clearTimeout(info.timeoutId);
    }
    this._timeoutInfo.clear();
    for (const controller of this._requestHandlerAbortControllers.values()) {
      controller.abort();
    }
    this._requestHandlerAbortControllers.clear();
    const error = McpError.fromError(ErrorCode.ConnectionClosed, "Connection closed");
    this._transport = void 0;
    this.onclose?.();
    for (const handler of responseHandlers.values()) {
      handler(error);
    }
  }
  _onerror(error) {
    this.onerror?.(error);
  }
  _onnotification(notification) {
    const handler = this._notificationHandlers.get(notification.method) ?? this.fallbackNotificationHandler;
    if (handler === void 0) {
      return;
    }
    Promise.resolve().then(() => handler(notification)).catch((error) => this._onerror(new Error(`Uncaught error in notification handler: ${error}`)));
  }
  _onrequest(request, extra) {
    const handler = this._requestHandlers.get(request.method) ?? this.fallbackRequestHandler;
    const capturedTransport = this._transport;
    const relatedTaskId = request.params?._meta?.[RELATED_TASK_META_KEY]?.taskId;
    const sessionId = capturedTransport?.sessionId;
    const store = this._taskStore;
    let relatedTaskFound = true;
    let relatedTaskLookup;
    if (relatedTaskId && store && this._taskMessageQueue && sessionId !== void 0) {
      relatedTaskFound = false;
      relatedTaskLookup = (async () => {
        if (!await store.getTask(relatedTaskId, sessionId)) {
          throw new McpError(ErrorCode.InvalidParams, `Task not found: ${relatedTaskId}`);
        }
        relatedTaskFound = true;
      })();
    }
    if (handler === void 0) {
      const errorResponse = {
        jsonrpc: "2.0",
        id: request.id,
        error: {
          code: ErrorCode.MethodNotFound,
          message: "Method not found"
        }
      };
      if (relatedTaskId && relatedTaskLookup) {
        const queuedError = { type: "error", message: errorResponse, timestamp: Date.now() };
        relatedTaskLookup.then(() => this._enqueueTaskMessage(relatedTaskId, queuedError, sessionId), () => capturedTransport?.send(errorResponse)).catch((error) => this._onerror(new Error(`Failed to send an error response: ${error}`)));
      } else if (relatedTaskId && this._taskMessageQueue) {
        this._enqueueTaskMessage(relatedTaskId, {
          type: "error",
          message: errorResponse,
          timestamp: Date.now()
        }, capturedTransport?.sessionId).catch((error) => this._onerror(new Error(`Failed to enqueue error response: ${error}`)));
      } else {
        capturedTransport?.send(errorResponse).catch((error) => this._onerror(new Error(`Failed to send an error response: ${error}`)));
      }
      return;
    }
    const abortController = new AbortController();
    this._requestHandlerAbortControllers.set(request.id, abortController);
    const taskCreationParams = isTaskAugmentedRequestParams(request.params) ? request.params.task : void 0;
    const taskStore = this._taskStore ? this.requestTaskStore(request, capturedTransport?.sessionId) : void 0;
    const fullExtra = {
      signal: abortController.signal,
      sessionId: capturedTransport?.sessionId,
      _meta: request.params?._meta,
      sendNotification: async (notification) => {
        if (abortController.signal.aborted)
          return;
        const notificationOptions = { relatedRequestId: request.id };
        if (relatedTaskId) {
          notificationOptions.relatedTask = { taskId: relatedTaskId };
        }
        await this.notification(notification, notificationOptions);
      },
      sendRequest: async (r, resultSchema, options) => {
        if (abortController.signal.aborted) {
          throw new McpError(ErrorCode.ConnectionClosed, "Request was cancelled");
        }
        const requestOptions = { ...options, relatedRequestId: request.id };
        if (relatedTaskId && !requestOptions.relatedTask) {
          requestOptions.relatedTask = { taskId: relatedTaskId };
        }
        const effectiveTaskId = requestOptions.relatedTask?.taskId ?? relatedTaskId;
        if (effectiveTaskId && taskStore) {
          await taskStore.updateTaskStatus(effectiveTaskId, "input_required");
        }
        return await this.request(r, resultSchema, requestOptions);
      },
      authInfo: extra?.authInfo,
      requestId: request.id,
      requestInfo: extra?.requestInfo,
      taskId: relatedTaskId,
      taskStore,
      taskRequestedTtl: taskCreationParams?.ttl,
      closeSSEStream: extra?.closeSSEStream,
      closeStandaloneSSEStream: extra?.closeStandaloneSSEStream
    };
    (relatedTaskLookup ?? Promise.resolve()).then(() => {
      if (relatedTaskLookup && abortController.signal.aborted) {
        throw new McpError(ErrorCode.ConnectionClosed, "Request was cancelled");
      }
      if (taskCreationParams) {
        this.assertTaskHandlerCapability(request.method);
      }
    }).then(() => handler(request, fullExtra)).then(async (result) => {
      if (abortController.signal.aborted) {
        return;
      }
      const response = {
        result,
        jsonrpc: "2.0",
        id: request.id
      };
      if (relatedTaskId && this._taskMessageQueue) {
        await this._enqueueTaskMessage(relatedTaskId, {
          type: "response",
          message: response,
          timestamp: Date.now()
        }, capturedTransport?.sessionId);
      } else {
        await capturedTransport?.send(response);
      }
    }, async (error) => {
      if (abortController.signal.aborted) {
        return;
      }
      const errorResponse = {
        jsonrpc: "2.0",
        id: request.id,
        error: {
          code: Number.isSafeInteger(error["code"]) ? error["code"] : ErrorCode.InternalError,
          message: error.message ?? "Internal error",
          ...error["data"] !== void 0 && { data: error["data"] }
        }
      };
      if (relatedTaskId && this._taskMessageQueue && relatedTaskFound) {
        await this._enqueueTaskMessage(relatedTaskId, {
          type: "error",
          message: errorResponse,
          timestamp: Date.now()
        }, capturedTransport?.sessionId);
      } else {
        await capturedTransport?.send(errorResponse);
      }
    }).catch((error) => this._onerror(new Error(`Failed to send response: ${error}`))).finally(() => {
      if (this._requestHandlerAbortControllers.get(request.id) === abortController) {
        this._requestHandlerAbortControllers.delete(request.id);
      }
    });
  }
  _onprogress(notification) {
    const { progressToken, ...params } = notification.params;
    const messageId = Number(progressToken);
    const handler = this._progressHandlers.get(messageId);
    if (!handler) {
      this._onerror(new Error(`Received a progress notification for an unknown token: ${JSON.stringify(notification)}`));
      return;
    }
    const responseHandler = this._responseHandlers.get(messageId);
    const timeoutInfo = this._timeoutInfo.get(messageId);
    if (timeoutInfo && responseHandler && timeoutInfo.resetTimeoutOnProgress) {
      try {
        this._resetTimeout(messageId);
      } catch (error) {
        this._responseHandlers.delete(messageId);
        this._progressHandlers.delete(messageId);
        this._cleanupTimeout(messageId);
        responseHandler(error);
        return;
      }
    }
    handler(params);
  }
  _onresponse(response) {
    const messageId = Number(response.id);
    const resolver = this._requestResolvers.get(messageId);
    if (resolver) {
      this._requestResolvers.delete(messageId);
      if (isJSONRPCResultResponse(response)) {
        resolver(response);
      } else {
        const error = new McpError(response.error.code, response.error.message, response.error.data);
        resolver(error);
      }
      return;
    }
    const handler = this._responseHandlers.get(messageId);
    if (handler === void 0) {
      this._onerror(new Error(`Received a response for an unknown message ID: ${JSON.stringify(response)}`));
      return;
    }
    this._responseHandlers.delete(messageId);
    this._cleanupTimeout(messageId);
    let isTaskResponse = false;
    if (isJSONRPCResultResponse(response) && response.result && typeof response.result === "object") {
      const result = response.result;
      if (result.task && typeof result.task === "object") {
        const task = result.task;
        if (typeof task.taskId === "string") {
          isTaskResponse = true;
          this._taskProgressTokens.set(task.taskId, messageId);
        }
      }
    }
    if (!isTaskResponse) {
      this._progressHandlers.delete(messageId);
    }
    if (isJSONRPCResultResponse(response)) {
      handler(response);
    } else {
      const error = McpError.fromError(response.error.code, response.error.message, response.error.data);
      handler(error);
    }
  }
  get transport() {
    return this._transport;
  }
  /**
   * Closes the connection.
   */
  async close() {
    await this._transport?.close();
  }
  /**
   * Sends a request and returns an AsyncGenerator that yields response messages.
   * The generator is guaranteed to end with either a 'result' or 'error' message.
   *
   * @example
   * ```typescript
   * const stream = protocol.requestStream(request, resultSchema, options);
   * for await (const message of stream) {
   *   switch (message.type) {
   *     case 'taskCreated':
   *       console.log('Task created:', message.task.taskId);
   *       break;
   *     case 'taskStatus':
   *       console.log('Task status:', message.task.status);
   *       break;
   *     case 'result':
   *       console.log('Final result:', message.result);
   *       break;
   *     case 'error':
   *       console.error('Error:', message.error);
   *       break;
   *   }
   * }
   * ```
   *
   * @experimental Use `client.experimental.tasks.requestStream()` to access this method.
   */
  async *requestStream(request, resultSchema, options) {
    const { task } = options ?? {};
    if (!task) {
      try {
        const result = await this.request(request, resultSchema, options);
        yield { type: "result", result };
      } catch (error) {
        yield {
          type: "error",
          error: error instanceof McpError ? error : new McpError(ErrorCode.InternalError, String(error))
        };
      }
      return;
    }
    let taskId;
    try {
      const createResult = await this.request(request, CreateTaskResultSchema, options);
      if (createResult.task) {
        taskId = createResult.task.taskId;
        yield { type: "taskCreated", task: createResult.task };
      } else {
        throw new McpError(ErrorCode.InternalError, "Task creation did not return a task");
      }
      while (true) {
        const task2 = await this.getTask({ taskId }, options);
        yield { type: "taskStatus", task: task2 };
        if (isTerminal(task2.status)) {
          if (task2.status === "completed") {
            const result = await this.getTaskResult({ taskId }, resultSchema, options);
            yield { type: "result", result };
          } else if (task2.status === "failed") {
            yield {
              type: "error",
              error: new McpError(ErrorCode.InternalError, `Task ${taskId} failed`)
            };
          } else if (task2.status === "cancelled") {
            yield {
              type: "error",
              error: new McpError(ErrorCode.InternalError, `Task ${taskId} was cancelled`)
            };
          }
          return;
        }
        if (task2.status === "input_required") {
          const result = await this.getTaskResult({ taskId }, resultSchema, options);
          yield { type: "result", result };
          return;
        }
        const pollInterval = task2.pollInterval ?? this._options?.defaultTaskPollInterval ?? 1e3;
        await new Promise((resolve) => setTimeout(resolve, pollInterval));
        options?.signal?.throwIfAborted();
      }
    } catch (error) {
      yield {
        type: "error",
        error: error instanceof McpError ? error : new McpError(ErrorCode.InternalError, String(error))
      };
    }
  }
  /**
   * Sends a request and waits for a response.
   *
   * Do not use this method to emit notifications! Use notification() instead.
   */
  request(request, resultSchema, options) {
    const { relatedRequestId, resumptionToken, onresumptiontoken, task, relatedTask } = options ?? {};
    return new Promise((resolve, reject) => {
      const earlyReject = (error) => {
        reject(error);
      };
      if (!this._transport) {
        earlyReject(new Error("Not connected"));
        return;
      }
      if (this._options?.enforceStrictCapabilities === true) {
        try {
          this.assertCapabilityForMethod(request.method);
          if (task) {
            this.assertTaskCapability(request.method);
          }
        } catch (e) {
          earlyReject(e);
          return;
        }
      }
      options?.signal?.throwIfAborted();
      const messageId = this._requestMessageId++;
      const jsonrpcRequest = {
        ...request,
        jsonrpc: "2.0",
        id: messageId
      };
      if (options?.onprogress) {
        this._progressHandlers.set(messageId, options.onprogress);
        jsonrpcRequest.params = {
          ...request.params,
          _meta: {
            ...request.params?._meta || {},
            progressToken: messageId
          }
        };
      }
      if (task) {
        jsonrpcRequest.params = {
          ...jsonrpcRequest.params,
          task
        };
      }
      if (relatedTask) {
        jsonrpcRequest.params = {
          ...jsonrpcRequest.params,
          _meta: {
            ...jsonrpcRequest.params?._meta || {},
            [RELATED_TASK_META_KEY]: relatedTask
          }
        };
      }
      const cancel = (reason) => {
        this._responseHandlers.delete(messageId);
        this._progressHandlers.delete(messageId);
        this._cleanupTimeout(messageId);
        this._transport?.send({
          jsonrpc: "2.0",
          method: "notifications/cancelled",
          params: {
            requestId: messageId,
            reason: String(reason)
          }
        }, { relatedRequestId, resumptionToken, onresumptiontoken }).catch((error2) => this._onerror(new Error(`Failed to send cancellation: ${error2}`)));
        const error = reason instanceof McpError ? reason : new McpError(ErrorCode.RequestTimeout, String(reason));
        reject(error);
      };
      this._responseHandlers.set(messageId, (response) => {
        if (options?.signal?.aborted) {
          return;
        }
        if (response instanceof Error) {
          return reject(response);
        }
        try {
          const parseResult = safeParse2(resultSchema, response.result);
          if (!parseResult.success) {
            reject(parseResult.error);
          } else {
            resolve(parseResult.data);
          }
        } catch (error) {
          reject(error);
        }
      });
      options?.signal?.addEventListener("abort", () => {
        cancel(options?.signal?.reason);
      });
      const timeout = options?.timeout ?? DEFAULT_REQUEST_TIMEOUT_MSEC;
      const timeoutHandler = () => cancel(McpError.fromError(ErrorCode.RequestTimeout, "Request timed out", { timeout }));
      this._setupTimeout(messageId, timeout, options?.maxTotalTimeout, timeoutHandler, options?.resetTimeoutOnProgress ?? false);
      const relatedTaskId = relatedTask?.taskId;
      if (relatedTaskId) {
        const responseResolver = (response) => {
          const handler = this._responseHandlers.get(messageId);
          if (handler) {
            handler(response);
          } else {
            this._onerror(new Error(`Response handler missing for side-channeled request ${messageId}`));
          }
        };
        this._requestResolvers.set(messageId, responseResolver);
        this._enqueueTaskMessage(relatedTaskId, {
          type: "request",
          message: jsonrpcRequest,
          timestamp: Date.now()
        }).catch((error) => {
          this._cleanupTimeout(messageId);
          reject(error);
        });
      } else {
        this._transport.send(jsonrpcRequest, { relatedRequestId, resumptionToken, onresumptiontoken }).catch((error) => {
          this._cleanupTimeout(messageId);
          reject(error);
        });
      }
    });
  }
  /**
   * Gets the current status of a task.
   *
   * @experimental Use `client.experimental.tasks.getTask()` to access this method.
   */
  async getTask(params, options) {
    return this.request({ method: "tasks/get", params }, GetTaskResultSchema, options);
  }
  /**
   * Retrieves the result of a completed task.
   *
   * @experimental Use `client.experimental.tasks.getTaskResult()` to access this method.
   */
  async getTaskResult(params, resultSchema, options) {
    return this.request({ method: "tasks/result", params }, resultSchema, options);
  }
  /**
   * Lists tasks, optionally starting from a pagination cursor.
   *
   * @experimental Use `client.experimental.tasks.listTasks()` to access this method.
   */
  async listTasks(params, options) {
    return this.request({ method: "tasks/list", params }, ListTasksResultSchema, options);
  }
  /**
   * Cancels a specific task.
   *
   * @experimental Use `client.experimental.tasks.cancelTask()` to access this method.
   */
  async cancelTask(params, options) {
    return this.request({ method: "tasks/cancel", params }, CancelTaskResultSchema, options);
  }
  /**
   * Emits a notification, which is a one-way message that does not expect a response.
   */
  async notification(notification, options) {
    if (!this._transport) {
      throw new Error("Not connected");
    }
    this.assertNotificationCapability(notification.method);
    const relatedTaskId = options?.relatedTask?.taskId;
    if (relatedTaskId) {
      const jsonrpcNotification2 = {
        ...notification,
        jsonrpc: "2.0",
        params: {
          ...notification.params,
          _meta: {
            ...notification.params?._meta || {},
            [RELATED_TASK_META_KEY]: options.relatedTask
          }
        }
      };
      await this._enqueueTaskMessage(relatedTaskId, {
        type: "notification",
        message: jsonrpcNotification2,
        timestamp: Date.now()
      });
      return;
    }
    const debouncedMethods = this._options?.debouncedNotificationMethods ?? [];
    const canDebounce = debouncedMethods.includes(notification.method) && !notification.params && !options?.relatedRequestId && !options?.relatedTask;
    if (canDebounce) {
      if (this._pendingDebouncedNotifications.has(notification.method)) {
        return;
      }
      this._pendingDebouncedNotifications.add(notification.method);
      Promise.resolve().then(() => {
        this._pendingDebouncedNotifications.delete(notification.method);
        if (!this._transport) {
          return;
        }
        let jsonrpcNotification2 = {
          ...notification,
          jsonrpc: "2.0"
        };
        if (options?.relatedTask) {
          jsonrpcNotification2 = {
            ...jsonrpcNotification2,
            params: {
              ...jsonrpcNotification2.params,
              _meta: {
                ...jsonrpcNotification2.params?._meta || {},
                [RELATED_TASK_META_KEY]: options.relatedTask
              }
            }
          };
        }
        this._transport?.send(jsonrpcNotification2, options).catch((error) => this._onerror(error));
      });
      return;
    }
    let jsonrpcNotification = {
      ...notification,
      jsonrpc: "2.0"
    };
    if (options?.relatedTask) {
      jsonrpcNotification = {
        ...jsonrpcNotification,
        params: {
          ...jsonrpcNotification.params,
          _meta: {
            ...jsonrpcNotification.params?._meta || {},
            [RELATED_TASK_META_KEY]: options.relatedTask
          }
        }
      };
    }
    await this._transport.send(jsonrpcNotification, options);
  }
  /**
   * Registers a handler to invoke when this protocol object receives a request with the given method.
   *
   * Note that this will replace any previous request handler for the same method.
   */
  setRequestHandler(requestSchema, handler) {
    const method = getMethodLiteral(requestSchema);
    this.assertRequestHandlerCapability(method);
    this._requestHandlers.set(method, (request, extra) => {
      const parsed = parseWithCompat(requestSchema, request);
      return Promise.resolve(handler(parsed, extra));
    });
  }
  /**
   * Removes the request handler for the given method.
   */
  removeRequestHandler(method) {
    this._requestHandlers.delete(method);
  }
  /**
   * Asserts that a request handler has not already been set for the given method, in preparation for a new one being automatically installed.
   */
  assertCanSetRequestHandler(method) {
    if (this._requestHandlers.has(method)) {
      throw new Error(`A request handler for ${method} already exists, which would be overridden`);
    }
  }
  /**
   * Registers a handler to invoke when this protocol object receives a notification with the given method.
   *
   * Note that this will replace any previous notification handler for the same method.
   */
  setNotificationHandler(notificationSchema, handler) {
    const method = getMethodLiteral(notificationSchema);
    this._notificationHandlers.set(method, (notification) => {
      const parsed = parseWithCompat(notificationSchema, notification);
      return Promise.resolve(handler(parsed));
    });
  }
  /**
   * Removes the notification handler for the given method.
   */
  removeNotificationHandler(method) {
    this._notificationHandlers.delete(method);
  }
  /**
   * Cleans up the progress handler associated with a task.
   * This should be called when a task reaches a terminal status.
   */
  _cleanupTaskProgressHandler(taskId) {
    const progressToken = this._taskProgressTokens.get(taskId);
    if (progressToken !== void 0) {
      this._progressHandlers.delete(progressToken);
      this._taskProgressTokens.delete(taskId);
    }
  }
  /**
   * Enqueues a task-related message for side-channel delivery via tasks/result.
   * @param taskId The task ID to associate the message with
   * @param message The message to enqueue
   * @param sessionId Optional session ID for binding the operation to a specific session
   * @throws Error if taskStore is not configured or if enqueue fails (e.g., queue overflow)
   *
   * Note: If enqueue fails, it's the TaskMessageQueue implementation's responsibility to handle
   * the error appropriately (e.g., by failing the task, logging, etc.). The Protocol layer
   * simply propagates the error.
   */
  async _enqueueTaskMessage(taskId, message, sessionId) {
    if (!this._taskStore || !this._taskMessageQueue) {
      throw new Error("Cannot enqueue task message: taskStore and taskMessageQueue are not configured");
    }
    const maxQueueSize = this._options?.maxTaskQueueSize;
    await this._taskMessageQueue.enqueue(taskId, message, sessionId ?? this._transport?.sessionId, maxQueueSize);
  }
  /**
   * Clears the message queue for a task and rejects any pending request resolvers.
   * @param taskId The task ID whose queue should be cleared
   * @param sessionId Optional session ID for binding the operation to a specific session
   */
  async _clearTaskQueue(taskId, sessionId) {
    if (this._taskMessageQueue) {
      const messages = await this._taskMessageQueue.dequeueAll(taskId, sessionId);
      for (const message of messages) {
        if (message.type === "request" && isJSONRPCRequest(message.message)) {
          const requestId = message.message.id;
          const resolver = this._requestResolvers.get(requestId);
          if (resolver) {
            resolver(new McpError(ErrorCode.InternalError, "Task cancelled or completed"));
            this._requestResolvers.delete(requestId);
          } else {
            this._onerror(new Error(`Resolver missing for request ${requestId} during task ${taskId} cleanup`));
          }
        }
      }
    }
  }
  /**
   * Waits for a task update (new messages or status change) with abort signal support.
   * Uses polling to check for updates at the task's configured poll interval.
   * @param taskId The task ID to wait for
   * @param signal Abort signal to cancel the wait
   * @param sessionId Session of the request that waits, passed to the task store
   * @returns Promise that resolves when an update occurs or rejects if aborted
   */
  async _waitForTaskUpdate(taskId, signal, sessionId) {
    let interval = this._options?.defaultTaskPollInterval ?? 1e3;
    try {
      const task = await this._taskStore?.getTask(taskId, sessionId);
      if (task?.pollInterval) {
        interval = task.pollInterval;
      }
    } catch {
    }
    return new Promise((resolve, reject) => {
      if (signal.aborted) {
        reject(new McpError(ErrorCode.InvalidRequest, "Request cancelled"));
        return;
      }
      const timeoutId = setTimeout(resolve, interval);
      signal.addEventListener("abort", () => {
        clearTimeout(timeoutId);
        reject(new McpError(ErrorCode.InvalidRequest, "Request cancelled"));
      }, { once: true });
    });
  }
  requestTaskStore(request, sessionId) {
    const taskStore = this._taskStore;
    if (!taskStore) {
      throw new Error("No task store configured");
    }
    return {
      createTask: async (taskParams) => {
        if (!request) {
          throw new Error("No request provided");
        }
        return await taskStore.createTask(taskParams, request.id, {
          method: request.method,
          params: request.params
        }, sessionId);
      },
      getTask: async (taskId) => {
        const task = await taskStore.getTask(taskId, sessionId);
        if (!task) {
          throw new McpError(ErrorCode.InvalidParams, "Failed to retrieve task: Task not found");
        }
        return task;
      },
      storeTaskResult: async (taskId, status, result) => {
        await taskStore.storeTaskResult(taskId, status, result, sessionId);
        const task = await taskStore.getTask(taskId, sessionId);
        if (task) {
          const notification = TaskStatusNotificationSchema.parse({
            method: "notifications/tasks/status",
            params: task
          });
          await this.notification(notification);
          if (isTerminal(task.status)) {
            this._cleanupTaskProgressHandler(taskId);
          }
        }
      },
      getTaskResult: (taskId) => {
        return taskStore.getTaskResult(taskId, sessionId);
      },
      updateTaskStatus: async (taskId, status, statusMessage) => {
        const task = await taskStore.getTask(taskId, sessionId);
        if (!task) {
          throw new McpError(ErrorCode.InvalidParams, `Task "${taskId}" not found - it may have been cleaned up`);
        }
        if (isTerminal(task.status)) {
          throw new McpError(ErrorCode.InvalidParams, `Cannot update task "${taskId}" from terminal status "${task.status}" to "${status}". Terminal states (completed, failed, cancelled) cannot transition to other states.`);
        }
        await taskStore.updateTaskStatus(taskId, status, statusMessage, sessionId);
        const updatedTask = await taskStore.getTask(taskId, sessionId);
        if (updatedTask) {
          const notification = TaskStatusNotificationSchema.parse({
            method: "notifications/tasks/status",
            params: updatedTask
          });
          await this.notification(notification);
          if (isTerminal(updatedTask.status)) {
            this._cleanupTaskProgressHandler(taskId);
          }
        }
      },
      listTasks: (cursor) => {
        return taskStore.listTasks(cursor, sessionId);
      }
    };
  }
};
function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function mergeCapabilities(base, additional) {
  const result = { ...base };
  for (const key in additional) {
    const k = key;
    const addValue = additional[k];
    if (addValue === void 0)
      continue;
    const baseValue = result[k];
    if (isPlainObject(baseValue) && isPlainObject(addValue)) {
      result[k] = { ...baseValue, ...addValue };
    } else {
      result[k] = addValue;
    }
  }
  return result;
}

// node_modules/@modelcontextprotocol/sdk/dist/esm/validation/ajv-provider.js
var import_ajv = __toESM(require_ajv(), 1);
var import_ajv_formats = __toESM(require_dist(), 1);
function createDefaultAjvInstance() {
  const ajv = new import_ajv.default({
    strict: false,
    validateFormats: true,
    validateSchema: false,
    allErrors: true
  });
  const addFormats = import_ajv_formats.default;
  addFormats(ajv);
  return ajv;
}
var AjvJsonSchemaValidator = class {
  /**
   * Create an AJV validator
   *
   * @param ajv - Optional pre-configured AJV instance. If not provided, a default instance will be created.
   *
   * @example
   * ```typescript
   * // Use default configuration (recommended for most cases)
   * import { AjvJsonSchemaValidator } from '@modelcontextprotocol/sdk/validation/ajv';
   * const validator = new AjvJsonSchemaValidator();
   *
   * // Or provide custom AJV instance for advanced configuration
   * import { Ajv } from 'ajv';
   * import addFormats from 'ajv-formats';
   *
   * const ajv = new Ajv({ validateFormats: true });
   * addFormats(ajv);
   * const validator = new AjvJsonSchemaValidator(ajv);
   * ```
   */
  constructor(ajv) {
    this._ajv = ajv ?? createDefaultAjvInstance();
  }
  /**
   * Create a validator for the given JSON Schema
   *
   * The validator is compiled once and can be reused multiple times.
   * If the schema has an $id, it will be cached by AJV automatically.
   *
   * @param schema - Standard JSON Schema object
   * @returns A validator function that validates input data
   */
  getValidator(schema) {
    const ajvValidator = "$id" in schema && typeof schema.$id === "string" ? this._ajv.getSchema(schema.$id) ?? this._ajv.compile(schema) : this._ajv.compile(schema);
    return (input) => {
      const valid = ajvValidator(input);
      if (valid) {
        return {
          valid: true,
          data: input,
          errorMessage: void 0
        };
      } else {
        return {
          valid: false,
          data: void 0,
          errorMessage: this._ajv.errorsText(ajvValidator.errors)
        };
      }
    };
  }
};

// node_modules/@modelcontextprotocol/sdk/dist/esm/experimental/tasks/server.js
var ExperimentalServerTasks = class {
  constructor(_server) {
    this._server = _server;
  }
  /**
   * Sends a request and returns an AsyncGenerator that yields response messages.
   * The generator is guaranteed to end with either a 'result' or 'error' message.
   *
   * This method provides streaming access to request processing, allowing you to
   * observe intermediate task status updates for task-augmented requests.
   *
   * @param request - The request to send
   * @param resultSchema - Zod schema for validating the result
   * @param options - Optional request options (timeout, signal, task creation params, etc.)
   * @returns AsyncGenerator that yields ResponseMessage objects
   *
   * @experimental
   */
  requestStream(request, resultSchema, options) {
    return this._server.requestStream(request, resultSchema, options);
  }
  /**
   * Sends a sampling request and returns an AsyncGenerator that yields response messages.
   * The generator is guaranteed to end with either a 'result' or 'error' message.
   *
   * For task-augmented requests, yields 'taskCreated' and 'taskStatus' messages
   * before the final result.
   *
   * @example
   * ```typescript
   * const stream = server.experimental.tasks.createMessageStream({
   *     messages: [{ role: 'user', content: { type: 'text', text: 'Hello' } }],
   *     maxTokens: 100
   * }, {
   *     onprogress: (progress) => {
   *         // Handle streaming tokens via progress notifications
   *         console.log('Progress:', progress.message);
   *     }
   * });
   *
   * for await (const message of stream) {
   *     switch (message.type) {
   *         case 'taskCreated':
   *             console.log('Task created:', message.task.taskId);
   *             break;
   *         case 'taskStatus':
   *             console.log('Task status:', message.task.status);
   *             break;
   *         case 'result':
   *             console.log('Final result:', message.result);
   *             break;
   *         case 'error':
   *             console.error('Error:', message.error);
   *             break;
   *     }
   * }
   * ```
   *
   * @param params - The sampling request parameters
   * @param options - Optional request options (timeout, signal, task creation params, onprogress, etc.)
   * @returns AsyncGenerator that yields ResponseMessage objects
   *
   * @experimental
   */
  createMessageStream(params, options) {
    const clientCapabilities = this._server.getClientCapabilities();
    if ((params.tools || params.toolChoice) && !clientCapabilities?.sampling?.tools) {
      throw new Error("Client does not support sampling tools capability.");
    }
    if (params.messages.length > 0) {
      const lastMessage = params.messages[params.messages.length - 1];
      const lastContent = Array.isArray(lastMessage.content) ? lastMessage.content : [lastMessage.content];
      const hasToolResults = lastContent.some((c) => c.type === "tool_result");
      const previousMessage = params.messages.length > 1 ? params.messages[params.messages.length - 2] : void 0;
      const previousContent = previousMessage ? Array.isArray(previousMessage.content) ? previousMessage.content : [previousMessage.content] : [];
      const hasPreviousToolUse = previousContent.some((c) => c.type === "tool_use");
      if (hasToolResults) {
        if (lastContent.some((c) => c.type !== "tool_result")) {
          throw new Error("The last message must contain only tool_result content if any is present");
        }
        if (!hasPreviousToolUse) {
          throw new Error("tool_result blocks are not matching any tool_use from the previous message");
        }
      }
      if (hasPreviousToolUse) {
        const toolUseIds = new Set(previousContent.filter((c) => c.type === "tool_use").map((c) => c.id));
        const toolResultIds = new Set(lastContent.filter((c) => c.type === "tool_result").map((c) => c.toolUseId));
        if (toolUseIds.size !== toolResultIds.size || ![...toolUseIds].every((id) => toolResultIds.has(id))) {
          throw new Error("ids of tool_result blocks and tool_use blocks from previous message do not match");
        }
      }
    }
    return this.requestStream({
      method: "sampling/createMessage",
      params
    }, CreateMessageResultSchema, options);
  }
  /**
   * Sends an elicitation request and returns an AsyncGenerator that yields response messages.
   * The generator is guaranteed to end with either a 'result' or 'error' message.
   *
   * For task-augmented requests (especially URL-based elicitation), yields 'taskCreated'
   * and 'taskStatus' messages before the final result.
   *
   * @example
   * ```typescript
   * const stream = server.experimental.tasks.elicitInputStream({
   *     mode: 'url',
   *     message: 'Please authenticate',
   *     elicitationId: 'auth-123',
   *     url: 'https://example.com/auth'
   * }, {
   *     task: { ttl: 300000 } // Task-augmented for long-running auth flow
   * });
   *
   * for await (const message of stream) {
   *     switch (message.type) {
   *         case 'taskCreated':
   *             console.log('Task created:', message.task.taskId);
   *             break;
   *         case 'taskStatus':
   *             console.log('Task status:', message.task.status);
   *             break;
   *         case 'result':
   *             console.log('User action:', message.result.action);
   *             break;
   *         case 'error':
   *             console.error('Error:', message.error);
   *             break;
   *     }
   * }
   * ```
   *
   * @param params - The elicitation request parameters
   * @param options - Optional request options (timeout, signal, task creation params, etc.)
   * @returns AsyncGenerator that yields ResponseMessage objects
   *
   * @experimental
   */
  elicitInputStream(params, options) {
    const clientCapabilities = this._server.getClientCapabilities();
    const mode = params.mode ?? "form";
    switch (mode) {
      case "url": {
        if (!clientCapabilities?.elicitation?.url) {
          throw new Error("Client does not support url elicitation.");
        }
        break;
      }
      case "form": {
        if (!clientCapabilities?.elicitation?.form) {
          throw new Error("Client does not support form elicitation.");
        }
        break;
      }
    }
    const normalizedParams = mode === "form" && params.mode === void 0 ? { ...params, mode: "form" } : params;
    return this.requestStream({
      method: "elicitation/create",
      params: normalizedParams
    }, ElicitResultSchema, options);
  }
  /**
   * Gets the current status of a task.
   *
   * @param taskId - The task identifier
   * @param options - Optional request options
   * @returns The task status
   *
   * @experimental
   */
  async getTask(taskId, options) {
    return this._server.getTask({ taskId }, options);
  }
  /**
   * Retrieves the result of a completed task.
   *
   * @param taskId - The task identifier
   * @param resultSchema - Zod schema for validating the result
   * @param options - Optional request options
   * @returns The task result
   *
   * @experimental
   */
  async getTaskResult(taskId, resultSchema, options) {
    return this._server.getTaskResult({ taskId }, resultSchema, options);
  }
  /**
   * Lists tasks with optional pagination.
   *
   * @param cursor - Optional pagination cursor
   * @param options - Optional request options
   * @returns List of tasks with optional next cursor
   *
   * @experimental
   */
  async listTasks(cursor, options) {
    return this._server.listTasks(cursor ? { cursor } : void 0, options);
  }
  /**
   * Cancels a running task.
   *
   * @param taskId - The task identifier
   * @param options - Optional request options
   *
   * @experimental
   */
  async cancelTask(taskId, options) {
    return this._server.cancelTask({ taskId }, options);
  }
};

// node_modules/@modelcontextprotocol/sdk/dist/esm/experimental/tasks/helpers.js
function assertToolsCallTaskCapability(requests, method, entityName) {
  if (!requests) {
    throw new Error(`${entityName} does not support task creation (required for ${method})`);
  }
  switch (method) {
    case "tools/call":
      if (!requests.tools?.call) {
        throw new Error(`${entityName} does not support task creation for tools/call (required for ${method})`);
      }
      break;
    default:
      break;
  }
}
function assertClientRequestTaskCapability(requests, method, entityName) {
  if (!requests) {
    throw new Error(`${entityName} does not support task creation (required for ${method})`);
  }
  switch (method) {
    case "sampling/createMessage":
      if (!requests.sampling?.createMessage) {
        throw new Error(`${entityName} does not support task creation for sampling/createMessage (required for ${method})`);
      }
      break;
    case "elicitation/create":
      if (!requests.elicitation?.create) {
        throw new Error(`${entityName} does not support task creation for elicitation/create (required for ${method})`);
      }
      break;
    default:
      break;
  }
}

// node_modules/@modelcontextprotocol/sdk/dist/esm/server/index.js
var Server = class extends Protocol {
  /**
   * Initializes this server with the given name and version information.
   */
  constructor(_serverInfo, options) {
    super(options);
    this._serverInfo = _serverInfo;
    this._loggingLevels = /* @__PURE__ */ new Map();
    this.LOG_LEVEL_SEVERITY = new Map(LoggingLevelSchema.options.map((level, index) => [level, index]));
    this.isMessageIgnored = (level, sessionId) => {
      const currentLevel = this._loggingLevels.get(sessionId);
      return currentLevel ? this.LOG_LEVEL_SEVERITY.get(level) < this.LOG_LEVEL_SEVERITY.get(currentLevel) : false;
    };
    this._capabilities = options?.capabilities ?? {};
    this._instructions = options?.instructions;
    this._jsonSchemaValidator = options?.jsonSchemaValidator ?? new AjvJsonSchemaValidator();
    this.setRequestHandler(InitializeRequestSchema, (request) => this._oninitialize(request));
    this.setNotificationHandler(InitializedNotificationSchema, () => this.oninitialized?.());
    if (this._capabilities.logging) {
      this.setRequestHandler(SetLevelRequestSchema, async (request, extra) => {
        const transportSessionId = extra.sessionId || extra.requestInfo?.headers["mcp-session-id"] || void 0;
        const { level } = request.params;
        const parseResult = LoggingLevelSchema.safeParse(level);
        if (parseResult.success) {
          this._loggingLevels.set(transportSessionId, parseResult.data);
        }
        return {};
      });
    }
  }
  /**
   * Access experimental features.
   *
   * WARNING: These APIs are experimental and may change without notice.
   *
   * @experimental
   */
  get experimental() {
    if (!this._experimental) {
      this._experimental = {
        tasks: new ExperimentalServerTasks(this)
      };
    }
    return this._experimental;
  }
  /**
   * Registers new capabilities. This can only be called before connecting to a transport.
   *
   * The new capabilities will be merged with any existing capabilities previously given (e.g., at initialization).
   */
  registerCapabilities(capabilities) {
    if (this.transport) {
      throw new Error("Cannot register capabilities after connecting to transport");
    }
    this._capabilities = mergeCapabilities(this._capabilities, capabilities);
  }
  /**
   * Override request handler registration to enforce server-side validation for tools/call.
   */
  setRequestHandler(requestSchema, handler) {
    const shape = getObjectShape(requestSchema);
    const methodSchema = shape?.method;
    if (!methodSchema) {
      throw new Error("Schema is missing a method literal");
    }
    const methodValue = getLiteralValue(methodSchema);
    if (typeof methodValue !== "string") {
      throw new Error("Schema method literal must be a string");
    }
    const method = methodValue;
    if (method === "tools/call") {
      const wrappedHandler = async (request, extra) => {
        const validatedRequest = safeParse2(CallToolRequestSchema, request);
        if (!validatedRequest.success) {
          const errorMessage = validatedRequest.error instanceof Error ? validatedRequest.error.message : String(validatedRequest.error);
          throw new McpError(ErrorCode.InvalidParams, `Invalid tools/call request: ${errorMessage}`);
        }
        const { params } = validatedRequest.data;
        const result = await Promise.resolve(handler(request, extra));
        if (params.task) {
          const taskValidationResult = safeParse2(CreateTaskResultSchema, result);
          if (!taskValidationResult.success) {
            const errorMessage = taskValidationResult.error instanceof Error ? taskValidationResult.error.message : String(taskValidationResult.error);
            throw new McpError(ErrorCode.InvalidParams, `Invalid task creation result: ${errorMessage}`);
          }
          return taskValidationResult.data;
        }
        const validationResult = safeParse2(CallToolResultSchema, result);
        if (!validationResult.success) {
          const errorMessage = validationResult.error instanceof Error ? validationResult.error.message : String(validationResult.error);
          throw new McpError(ErrorCode.InvalidParams, `Invalid tools/call result: ${errorMessage}`);
        }
        return validationResult.data;
      };
      return super.setRequestHandler(requestSchema, wrappedHandler);
    }
    return super.setRequestHandler(requestSchema, handler);
  }
  assertCapabilityForMethod(method) {
    switch (method) {
      case "sampling/createMessage":
        if (!this._clientCapabilities?.sampling) {
          throw new Error(`Client does not support sampling (required for ${method})`);
        }
        break;
      case "elicitation/create":
        if (!this._clientCapabilities?.elicitation) {
          throw new Error(`Client does not support elicitation (required for ${method})`);
        }
        break;
      case "roots/list":
        if (!this._clientCapabilities?.roots) {
          throw new Error(`Client does not support listing roots (required for ${method})`);
        }
        break;
      case "ping":
        break;
    }
  }
  assertNotificationCapability(method) {
    switch (method) {
      case "notifications/message":
        if (!this._capabilities.logging) {
          throw new Error(`Server does not support logging (required for ${method})`);
        }
        break;
      case "notifications/resources/updated":
      case "notifications/resources/list_changed":
        if (!this._capabilities.resources) {
          throw new Error(`Server does not support notifying about resources (required for ${method})`);
        }
        break;
      case "notifications/tools/list_changed":
        if (!this._capabilities.tools) {
          throw new Error(`Server does not support notifying of tool list changes (required for ${method})`);
        }
        break;
      case "notifications/prompts/list_changed":
        if (!this._capabilities.prompts) {
          throw new Error(`Server does not support notifying of prompt list changes (required for ${method})`);
        }
        break;
      case "notifications/elicitation/complete":
        if (!this._clientCapabilities?.elicitation?.url) {
          throw new Error(`Client does not support URL elicitation (required for ${method})`);
        }
        break;
      case "notifications/cancelled":
        break;
      case "notifications/progress":
        break;
    }
  }
  assertRequestHandlerCapability(method) {
    if (!this._capabilities) {
      return;
    }
    switch (method) {
      case "completion/complete":
        if (!this._capabilities.completions) {
          throw new Error(`Server does not support completions (required for ${method})`);
        }
        break;
      case "logging/setLevel":
        if (!this._capabilities.logging) {
          throw new Error(`Server does not support logging (required for ${method})`);
        }
        break;
      case "prompts/get":
      case "prompts/list":
        if (!this._capabilities.prompts) {
          throw new Error(`Server does not support prompts (required for ${method})`);
        }
        break;
      case "resources/list":
      case "resources/templates/list":
      case "resources/read":
        if (!this._capabilities.resources) {
          throw new Error(`Server does not support resources (required for ${method})`);
        }
        break;
      case "tools/call":
      case "tools/list":
        if (!this._capabilities.tools) {
          throw new Error(`Server does not support tools (required for ${method})`);
        }
        break;
      case "tasks/get":
      case "tasks/list":
      case "tasks/result":
      case "tasks/cancel":
        if (!this._capabilities.tasks) {
          throw new Error(`Server does not support tasks capability (required for ${method})`);
        }
        break;
      case "ping":
      case "initialize":
        break;
    }
  }
  assertTaskCapability(method) {
    assertClientRequestTaskCapability(this._clientCapabilities?.tasks?.requests, method, "Client");
  }
  assertTaskHandlerCapability(method) {
    if (!this._capabilities) {
      return;
    }
    assertToolsCallTaskCapability(this._capabilities.tasks?.requests, method, "Server");
  }
  async _oninitialize(request) {
    const requestedVersion = request.params.protocolVersion;
    this._clientCapabilities = request.params.capabilities;
    this._clientVersion = request.params.clientInfo;
    const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.includes(requestedVersion) ? requestedVersion : LATEST_PROTOCOL_VERSION;
    return {
      protocolVersion,
      capabilities: this.getCapabilities(),
      serverInfo: this._serverInfo,
      ...this._instructions && { instructions: this._instructions }
    };
  }
  /**
   * After initialization has completed, this will be populated with the client's reported capabilities.
   */
  getClientCapabilities() {
    return this._clientCapabilities;
  }
  /**
   * After initialization has completed, this will be populated with information about the client's name and version.
   */
  getClientVersion() {
    return this._clientVersion;
  }
  getCapabilities() {
    return this._capabilities;
  }
  async ping() {
    return this.request({ method: "ping" }, EmptyResultSchema);
  }
  // Implementation
  async createMessage(params, options) {
    if (params.tools || params.toolChoice) {
      if (!this._clientCapabilities?.sampling?.tools) {
        throw new Error("Client does not support sampling tools capability.");
      }
    }
    if (params.messages.length > 0) {
      const lastMessage = params.messages[params.messages.length - 1];
      const lastContent = Array.isArray(lastMessage.content) ? lastMessage.content : [lastMessage.content];
      const hasToolResults = lastContent.some((c) => c.type === "tool_result");
      const previousMessage = params.messages.length > 1 ? params.messages[params.messages.length - 2] : void 0;
      const previousContent = previousMessage ? Array.isArray(previousMessage.content) ? previousMessage.content : [previousMessage.content] : [];
      const hasPreviousToolUse = previousContent.some((c) => c.type === "tool_use");
      if (hasToolResults) {
        if (lastContent.some((c) => c.type !== "tool_result")) {
          throw new Error("The last message must contain only tool_result content if any is present");
        }
        if (!hasPreviousToolUse) {
          throw new Error("tool_result blocks are not matching any tool_use from the previous message");
        }
      }
      if (hasPreviousToolUse) {
        const toolUseIds = new Set(previousContent.filter((c) => c.type === "tool_use").map((c) => c.id));
        const toolResultIds = new Set(lastContent.filter((c) => c.type === "tool_result").map((c) => c.toolUseId));
        if (toolUseIds.size !== toolResultIds.size || ![...toolUseIds].every((id) => toolResultIds.has(id))) {
          throw new Error("ids of tool_result blocks and tool_use blocks from previous message do not match");
        }
      }
    }
    if (params.tools) {
      return this.request({ method: "sampling/createMessage", params }, CreateMessageResultWithToolsSchema, options);
    }
    return this.request({ method: "sampling/createMessage", params }, CreateMessageResultSchema, options);
  }
  /**
   * Creates an elicitation request for the given parameters.
   * For backwards compatibility, `mode` may be omitted for form requests and will default to `'form'`.
   * @param params The parameters for the elicitation request.
   * @param options Optional request options.
   * @returns The result of the elicitation request.
   */
  async elicitInput(params, options) {
    const mode = params.mode ?? "form";
    switch (mode) {
      case "url": {
        if (!this._clientCapabilities?.elicitation?.url) {
          throw new Error("Client does not support url elicitation.");
        }
        const urlParams = params;
        return this.request({ method: "elicitation/create", params: urlParams }, ElicitResultSchema, options);
      }
      case "form": {
        if (!this._clientCapabilities?.elicitation?.form) {
          throw new Error("Client does not support form elicitation.");
        }
        const formParams = params.mode === "form" ? params : { ...params, mode: "form" };
        const result = await this.request({ method: "elicitation/create", params: formParams }, ElicitResultSchema, options);
        if (result.action === "accept" && result.content && formParams.requestedSchema) {
          try {
            const validator = this._jsonSchemaValidator.getValidator(formParams.requestedSchema);
            const validationResult = validator(result.content);
            if (!validationResult.valid) {
              throw new McpError(ErrorCode.InvalidParams, `Elicitation response content does not match requested schema: ${validationResult.errorMessage}`);
            }
          } catch (error) {
            if (error instanceof McpError) {
              throw error;
            }
            throw new McpError(ErrorCode.InternalError, `Error validating elicitation response: ${error instanceof Error ? error.message : String(error)}`);
          }
        }
        return result;
      }
    }
  }
  /**
   * Creates a reusable callback that, when invoked, will send a `notifications/elicitation/complete`
   * notification for the specified elicitation ID.
   *
   * @param elicitationId The ID of the elicitation to mark as complete.
   * @param options Optional notification options. Useful when the completion notification should be related to a prior request.
   * @returns A function that emits the completion notification when awaited.
   */
  createElicitationCompletionNotifier(elicitationId, options) {
    if (!this._clientCapabilities?.elicitation?.url) {
      throw new Error("Client does not support URL elicitation (required for notifications/elicitation/complete)");
    }
    return () => this.notification({
      method: "notifications/elicitation/complete",
      params: {
        elicitationId
      }
    }, options);
  }
  async listRoots(params, options) {
    return this.request({ method: "roots/list", params }, ListRootsResultSchema, options);
  }
  /**
   * Sends a logging message to the client, if connected.
   * Note: You only need to send the parameters object, not the entire JSON RPC message
   * @see LoggingMessageNotification
   * @param params
   * @param sessionId optional for stateless and backward compatibility
   */
  async sendLoggingMessage(params, sessionId) {
    if (this._capabilities.logging) {
      if (!this.isMessageIgnored(params.level, sessionId)) {
        return this.notification({ method: "notifications/message", params });
      }
    }
  }
  async sendResourceUpdated(params) {
    return this.notification({
      method: "notifications/resources/updated",
      params
    });
  }
  async sendResourceListChanged() {
    return this.notification({
      method: "notifications/resources/list_changed"
    });
  }
  async sendToolListChanged() {
    return this.notification({ method: "notifications/tools/list_changed" });
  }
  async sendPromptListChanged() {
    return this.notification({ method: "notifications/prompts/list_changed" });
  }
};

// node_modules/@modelcontextprotocol/sdk/dist/esm/server/stdio.js
import process2 from "node:process";

// node_modules/@modelcontextprotocol/sdk/dist/esm/shared/stdio.js
var STDIO_DEFAULT_MAX_BUFFER_SIZE = 10 * 1024 * 1024;
var ReadBuffer = class {
  constructor(options) {
    this._maxBufferSize = options?.maxBufferSize ?? STDIO_DEFAULT_MAX_BUFFER_SIZE;
  }
  append(chunk) {
    const newSize = (this._buffer?.length ?? 0) + chunk.length;
    if (newSize > this._maxBufferSize) {
      this.clear();
      throw new Error(`ReadBuffer exceeded maximum size of ${this._maxBufferSize} bytes`);
    }
    this._buffer = this._buffer ? Buffer.concat([this._buffer, chunk]) : chunk;
  }
  readMessage() {
    if (!this._buffer) {
      return null;
    }
    const index = this._buffer.indexOf("\n");
    if (index === -1) {
      return null;
    }
    const line = this._buffer.toString("utf8", 0, index).replace(/\r$/, "");
    this._buffer = this._buffer.subarray(index + 1);
    return deserializeMessage(line);
  }
  clear() {
    this._buffer = void 0;
  }
};
function deserializeMessage(line) {
  return JSONRPCMessageSchema.parse(JSON.parse(line));
}
function serializeMessage(message) {
  return JSON.stringify(message) + "\n";
}

// node_modules/@modelcontextprotocol/sdk/dist/esm/server/stdio.js
var StdioServerTransport = class {
  constructor(_stdin = process2.stdin, _stdout = process2.stdout, options) {
    this._stdin = _stdin;
    this._stdout = _stdout;
    this._started = false;
    this._ondata = (chunk) => {
      try {
        this._readBuffer.append(chunk);
        this.processReadBuffer();
      } catch (error) {
        this.onerror?.(error);
        this.close().catch(() => {
        });
      }
    };
    this._onerror = (error) => {
      this.onerror?.(error);
    };
    this._readBuffer = new ReadBuffer({ maxBufferSize: options?.maxBufferSize });
  }
  /**
   * Starts listening for messages on stdin.
   */
  async start() {
    if (this._started) {
      throw new Error("StdioServerTransport already started! If using Server class, note that connect() calls start() automatically.");
    }
    this._started = true;
    this._stdin.on("data", this._ondata);
    this._stdin.on("error", this._onerror);
  }
  processReadBuffer() {
    while (true) {
      try {
        const message = this._readBuffer.readMessage();
        if (message === null) {
          break;
        }
        this.onmessage?.(message);
      } catch (error) {
        this.onerror?.(error);
      }
    }
  }
  async close() {
    this._stdin.off("data", this._ondata);
    this._stdin.off("error", this._onerror);
    const remainingDataListeners = this._stdin.listenerCount("data");
    if (remainingDataListeners === 0) {
      this._stdin.pause();
    }
    this._readBuffer.clear();
    this.onclose?.();
  }
  send(message) {
    return new Promise((resolve) => {
      const json = serializeMessage(message);
      if (this._stdout.write(json)) {
        resolve();
      } else {
        this._stdout.once("drain", resolve);
      }
    });
  }
};

// src/upgrade.ts
var UPGRADE_TOOL = {
  name: "drillmaster_upgrade",
  description: `Moves this project's Drillmaster pin (drillmaster.json in its Drillmaster repository) to this plugin's version, ${VERSION}: only when Owner's latest message is the command ${UPGRADE_SKILL}, as only Owner moves it. Says what moved, or what stands in the way. Call it only from the ${UPGRADE_SKILL} skill.`,
  inputSchema: { type: "object", properties: {} }
};
async function upgradeInSession(projectDir, env, serverUrlOf) {
  const project2 = projectToServe(projectDir);
  if (!project2) return { text: NOT_A_PROJECT, isError: true };
  let pin;
  try {
    pin = await pinnedVersion(project2.key, project2.place, env, { strict: true });
  } catch (error) {
    return { text: `Drillmaster could not read the pin in ${project2.place.url}: ${error instanceof Error ? error.message : String(error)}. Nothing moved.`, isError: true };
  }
  const cannotServe = cannotServeReason(pin);
  if (cannotServe) return { text: `Nothing moved. ${cannotServe}`, isError: true };
  if (pinStanding(pin) === "current") return { text: `This project is already pinned to Drillmaster ${VERSION}, this plugin's version. Nothing to move.` };
  try {
    const move = await requestJson(await serverUrlOf(project2), "POST", "/projects/pin", { project: projectDir });
    const where = `${project2.place.url} (${project2.place.folder}/drillmaster.json)`;
    if (!move.moved) return { text: `This project is already pinned to Drillmaster ${move.to} in ${where}. Nothing to move.` };
    return {
      text: [
        `Moved this project's pin from Drillmaster ${move.from ?? "(none)"} to ${move.to}, in ${where}. Drillmaster ${move.to} serves it; no restart is needed.`,
        move.published ? "What Drillmaster kept on this machine while the pin was behind is now in the Drillmaster repository." : "What Drillmaster kept on this machine while the pin was behind could not be pushed yet; it tries again at the next stage end.",
        'Sessions and machines still on an older plugin can no longer serve this project: update the plugin there (Drillmaster README, "Upgrading").'
      ].join(" ")
    };
  } catch (error) {
    return { text: error instanceof Error ? error.message : String(error), isError: true };
  }
}

// src/viewer.ts
import { spawn } from "node:child_process";
import os from "node:os";
var VIEWER_OPEN_TOOL = {
  name: "viewer_open",
  description: "Opens this project's read-only Drillmaster viewer in Owner's default browser, unless system_browser is false, and gives its address. Starts the project's server first when it isn't running. Pass system_browser: false when you open the address in a browser inside Claude yourself. Show Owner the address as a link.",
  inputSchema: {
    type: "object",
    properties: {
      system_browser: {
        type: "boolean",
        description: "Whether to open the viewer in Owner's default browser (default true). False when you open the address in Claude's own browser pane, so it doesn't open twice."
      }
    }
  }
};
var VIEWER_OPEN_ARGUMENTS = "viewer_open takes one optional argument, system_browser (true or false): nothing was opened. Call viewer_open({}) or viewer_open({system_browser: false}).";
function systemBrowserOf(args) {
  const keys = Object.keys(args);
  if (keys.some((name) => name !== "system_browser")) return void 0;
  if (args.system_browser === void 0) return { systemBrowser: true };
  return typeof args.system_browser === "boolean" ? { systemBrowser: args.system_browser } : void 0;
}
var NOT_A_PROJECT_TO_VIEW = "This folder is not a Drillmaster project: it has no .drillmaster file, so there is no viewer to open. Owner sets it up with /drillmaster:setup.";
async function openViewer(projectDir, env = process.env, options = {}) {
  const { systemBrowser = true, open: open2 = openInBrowser, startCommand } = options;
  const project2 = projectToServe(projectDir);
  if (!project2) return { text: NOT_A_PROJECT_TO_VIEW };
  const before = await runningProjectServerOf(project2.key, env);
  const serverUrl = await findOrStartProjectServer(project2, env, startCommand);
  const url = `${serverUrl}/`;
  const opens = systemBrowser && env.DRILLMASTER_BROWSER !== "none";
  if (opens) open2(url);
  const lines = [
    `Drillmaster viewer of this project: ${url}`,
    ...serverChange(before, serverUrl),
    opens ? "Asked the default browser to open it." : !systemBrowser ? "Not opened in the system browser (system_browser: false): open the address in Claude's browser pane." : "Not opened in a browser (DRILLMASTER_BROWSER=none): open the address."
  ];
  return { url, text: lines.join("\n") };
}
function serverChange(before, serverUrl) {
  if (!before) return ["The project's server wasn't running, so Drillmaster started it."];
  if (before.url !== serverUrl) return [`The project's server ran Drillmaster ${before.version ?? "of another version"}, so Drillmaster restarted it at the version this project pins.`];
  return [];
}
function openInBrowser(url) {
  const [opener, openerArgs] = process.platform === "win32" ? ["cmd", ["/c", "start", "", url]] : process.platform === "darwin" ? ["open", [url]] : ["xdg-open", [url]];
  const browser = spawn(opener, openerArgs, { cwd: os.tmpdir(), detached: true, stdio: "ignore", windowsHide: true });
  browser.on("error", () => {
  });
  browser.unref();
}

// src/mcp/shim.ts
var errorResult = (text) => ({ content: [{ type: "text", text }], isError: true });
function setupPlaceOf(projectDir, toolName, toolArgs) {
  if (toolName !== "workflow_setup" || typeof toolArgs.drillmaster_repository !== "string") return void 0;
  return { url: toolArgs.drillmaster_repository, folder: typeof toolArgs.folder === "string" ? toolArgs.folder : defaultFolderOf(projectDir) };
}
async function runShim(env = process.env) {
  const projectDir = env.CLAUDE_PROJECT_DIR ?? process.cwd();
  const serverUrlByProject = /* @__PURE__ */ new Map();
  const serverUrlOf = async (project2) => {
    const known = serverUrlByProject.get(project2.key);
    if (known) return known;
    const url = await findOrStartProjectServer(project2, env);
    serverUrlByProject.set(project2.key, url);
    return url;
  };
  const mcp = new Server({ name: "drillmaster", version: VERSION }, { capabilities: { tools: {} } });
  const viewerOpen = async (args) => {
    const asked = systemBrowserOf(args);
    if (!asked) return errorResult(VIEWER_OPEN_ARGUMENTS);
    try {
      const { text } = await openViewer(projectDir, env, asked);
      const project2 = projectToServe(projectDir);
      if (project2) serverUrlByProject.delete(project2.key);
      return { content: [{ type: "text", text }] };
    } catch (error) {
      return errorResult(`Drillmaster could not open the viewer: ${error instanceof Error ? error.message : String(error)}`);
    }
  };
  const upgrade = async () => {
    const { text, isError } = await upgradeInSession(projectDir, env, serverUrlOf);
    const project2 = projectToServe(projectDir);
    if (project2) serverUrlByProject.delete(project2.key);
    return { content: [{ type: "text", text }], ...isError ? { isError } : {} };
  };
  mcp.setRequestHandler(ListToolsRequestSchema, async () => {
    const ownTools = [VIEWER_OPEN_TOOL, UPGRADE_TOOL];
    const project2 = projectToServe(projectDir);
    if (!project2) return { tools: [...TOOLS, ...ownTools] };
    try {
      const { tools } = await requestJson(await serverUrlOf(project2), "GET", "/tools");
      return { tools: [...tools, ...ownTools] };
    } catch {
      return { tools: [...TOOLS, ...ownTools] };
    }
  });
  mcp.setRequestHandler(CallToolRequestSchema, async (request) => {
    if (request.params.name === VIEWER_OPEN_TOOL.name) return viewerOpen(request.params.arguments ?? {});
    if (request.params.name === UPGRADE_TOOL.name) return upgrade();
    const toolArgs = request.params.arguments ?? {};
    const project2 = projectToServe(projectDir, setupPlaceOf(projectDir, request.params.name, toolArgs));
    if (!project2) return errorResult(refusalOfOldCall(request.params.name, toolArgs) ?? NOT_A_PROJECT);
    try {
      const { structuredContent: _structured, ...result } = await requestJson(await serverUrlOf(project2), "POST", "/tools/call", {
        project: projectDir,
        name: request.params.name,
        arguments: toolArgs,
        ...toolUseIdOf(request.params._meta)
      });
      return result;
    } catch (error) {
      serverUrlByProject.delete(project2.key);
      return errorResult(`Drillmaster server error: ${error instanceof Error ? error.message : String(error)}`);
    }
  });
  await mcp.connect(new StdioServerTransport());
}
function toolUseIdOf(meta) {
  const id = meta?.["claudecode/toolUseId"];
  return typeof id === "string" && id ? { tool_use_id: id } : {};
}

// src/cli.ts
var USAGE = `drillmaster ${VERSION}

Usage:
  drillmaster daemon --key <project>    Run the server of one project (the plugin starts it).
  drillmaster mcp                       Run the stdio MCP server for Claude Code.
  drillmaster init --objective <text> --measure <name> [--measure <name>] --repository <git url> [--folder <name>] [--project <dir>]
                                        Set the project up: workflow 0.0.0 from Owner's objective, kept in
                                        the folder of the Drillmaster repository, named in .drillmaster.
  drillmaster inspect [--project <dir>] [--json]
                                        Show the project's events and folded state.
  drillmaster open-viewer [--project <dir>]
                                        Open the project's read-only viewer in the browser, and give its address
                                        (starts the project's server when it isn't running).
  drillmaster upgrade [--project <dir>]
                                        Pin the project to this Drillmaster, ${VERSION}, never back: the
                                        running server stops, the pin is pushed to the Drillmaster
                                        repository's main, and the next session or tool call starts
                                        ${VERSION}. In a session, Owner types /drillmaster:upgrade.

Environment:
  DRILLMASTER_HOME      Where the server keeps its port file, events and repository clones (default ~/.drillmaster).
  DRILLMASTER_REVIEWER  claude (default) | scripted:<file> | none
  DRILLMASTER_CLAUDE    the claude executable for the reviewer (default: claude)
  DRILLMASTER_REVIEW_MODEL, DRILLMASTER_REVIEW_TIMEOUT (seconds per attempt, default 90),
  DRILLMASTER_REVIEW_ATTEMPTS (default 2)
  DRILLMASTER_CLOCK     system | fixed:<iso time>
  DRILLMASTER_BROWSER   none gives the viewer's address without opening a browser.
  DRILLMASTER_RECORD    1 keeps raw hook payloads in the work traces, for test fixtures.
`;
async function runCommand(argv) {
  const [command, ...commandArgs] = argv;
  switch (command) {
    case "daemon": {
      const { values } = parseArgs({ args: commandArgs, options: { key: { type: "string" } } });
      if (!values.key) throw new Error(`daemon needs --key: the project it serves.

${USAGE}`);
      return runDaemon(values.key);
    }
    case "mcp":
      return runShim();
    case "init": {
      const { values } = parseArgs({
        args: commandArgs,
        options: {
          objective: { type: "string" },
          measure: { type: "string", multiple: true },
          repository: { type: "string" },
          folder: { type: "string" },
          project: { type: "string" }
        }
      });
      if (!values.objective || !values.measure?.length || !values.repository) throw new Error(`init needs --objective, at least one --measure, and --repository.

${USAGE}`);
      const projectDir = values.project ?? process.cwd();
      const project2 = projectToServe(projectDir, { url: values.repository, folder: values.folder ?? defaultFolderOf(projectDir) });
      const url = await findOrStartProjectServer(project2);
      const { workflow } = await requestJson(url, "POST", "/projects/init", {
        project: projectDir,
        objective: { text: values.objective, measures: values.measure },
        drillmaster_repository: values.repository,
        ...values.folder ? { folder: values.folder } : {}
      });
      console.log(JSON.stringify(workflow, null, 2));
      return;
    }
    case "inspect": {
      const { values } = parseArgs({ args: commandArgs, options: { project: { type: "string" }, json: { type: "boolean" } } });
      const projectDir = values.project ?? process.cwd();
      const url = await findOrStartProjectServer(requireProject(projectDir));
      const inspection = await requestJson(url, "GET", `/state?idle=1&project=${encodeURIComponent(projectDir)}`);
      if (values.json) console.log(JSON.stringify(inspection, null, 2));
      else console.log(`${inspection.events.length} events

${JSON.stringify(inspection.state, null, 2)}`);
      return;
    }
    case "open":
      throw new Error(`drillmaster open is now drillmaster open-viewer.

${USAGE}`);
    case "open-viewer": {
      const { values } = parseArgs({ args: commandArgs, options: { project: { type: "string" } } });
      const projectDir = values.project ?? process.cwd();
      requireProject(projectDir);
      console.log((await openViewer(projectDir)).text);
      return;
    }
    case "upgrade": {
      const { values } = parseArgs({ args: commandArgs, options: { project: { type: "string" } } });
      const { project: project2, from, version, stopped } = await upgradeProject(values.project ?? process.cwd());
      console.log(`Pinned Drillmaster ${version}${from ? ` (was ${from})` : ""} in ${project2.place.url} (${project2.place.folder}/drillmaster.json).${stopped ? " The running server stopped;" : ""} The next session or tool call starts ${version}.`);
      return;
    }
    case void 0:
    case "--help":
    case "help":
      console.log(USAGE);
      return;
    case "--version":
      console.log(VERSION);
      return;
    default:
      throw new Error(`Unknown command: ${command}

${USAGE}`);
  }
}
function requireProject(projectDir) {
  const project2 = projectToServe(projectDir);
  if (!project2) throw new Error(`${projectDir} is not a Drillmaster project: it has no .drillmaster file. Set it up with /drillmaster:setup, or drillmaster init.`);
  return project2;
}
runCommand(process.argv.slice(2)).catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
