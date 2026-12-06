# ZekCap: Caatinga Multi-Contract Orchestration (`ctg`)

---

## 1. Role in Both Hackathon Tracks

ZekCap uses **Caatinga (`@caatinga/cli@3.14.0`, `@caatinga/core@3.14.0`)** to build, deploy, wire, smoke-test, status-check and generate TypeScript bindings for **21 contract instances from 13 Soroban codebases**, all declared in one [caatinga.config.ts](../caatinga.config.ts). ZekCap contract IDs are never copied by hand: dependents get them through `${contracts.<name>.contractId}`, token contracts are derived from asset code and issuer, and the app reads the generated manifest. The one literal address is the external Reflector oracle.

| Group | Instances (`dependsOn`) |
|---|---|
| V1 registries and verifier | `credentialRegistry`, `policyRegistry`, `zkVerifier` |
| V1 controller | `creditController` (`credentialRegistry`, `policyRegistry`, `zkVerifier`) |
| V1 markets | `marketA`, `marketB` (`lending-market`); `xlmMarketQ`, `xlmMarketO` (`xlm-market`); each depends on `creditController`, `policyRegistry` |
| V3 registries and verifier | `assetRegistry`, `oracleRouter` (`assetRegistry`), `tierPolicyRegistry`, `zkVerifierV3` |
| V3 controller | `creditControllerV3` (`credentialRegistry`, `tierPolicyRegistry`, `zkVerifierV3`, `oracleRouter`, `assetRegistry`, `creditController`) |
| V3 vaults | `vaultUsdc`, `vaultEurc`, `vaultUsdt0`, `vaultEth` (`lending-vault`) |
| V3 markets | `marketV3Usdc`, `marketV3Eurc`, `marketV3Usdt0`, `marketV3Eth` (`lending-market-v3`; each depends on `creditControllerV3`, its vault, `oracleRouter`, `tierPolicyRegistry`) |

Current `ctg status --strict` and `ctg smoke` output: [evidence/caatinga-status.md](./evidence/caatinga-status.md). The section below describes the mechanism with the V1 contracts as the example; V3 uses the same pattern (`postDeploy` registers each V3 market with the controller and binds each vault to its market; `postDeployRead` checks every link).

---

## 2. Declarative Dependency Resolution (`caatinga.config.ts`)

Instead of copying contract addresses manually between deploy commands:

- Constructor arguments (`deployArgs`) reference deployed upstream contracts via `${contracts.<name>.contractId}`.
- Post-deploy contract wiring (`postDeploy`, executed via `ctg wire`) invokes:
  - `credentialRegistry.set_issuer`
  - `creditController.register_market` (`marketA`, `marketB`)
  - `policyRegistry.register_market_owner` (`marketA`, `marketB`)
- Link read-back (`postDeployRead`, part of `ctg wire`) checks `is_issuer`, `is_market_enabled` and `get_market_owner` on-chain and fails the wire if one is wrong. Transcript: [evidence/caatinga-status.md](./evidence/caatinga-status.md).
- Read-only smoke assertions (`smoke.reads`, executed via `ctg smoke`) assert `is_issuer == true`, `is_market_enabled(marketA) == true`, `is_market_enabled(marketB) == true`, plus `zkVerifier.vk_metadata()` and `get_pool()` on `marketA`, `marketB`, `xlmMarketQ` and `xlmMarketO` (8 reads).

---

## 3. Workflow Commands & Generated Artifacts

| Command | Purpose | Output Artifact |
|---|---|---|
| `ctg build` | Builds all Rust WASM artifacts targeting `wasm32v1-none` | `./target/wasm32v1-none/release/*.wasm` |
| `ctg deploy --network testnet --source zekcap-deployer` | Uploads WASMs, deploys in topological dependency order, executes `postDeploy` hooks | `caatinga.artifacts.json` |
| `ctg wire --network testnet --source zekcap-admin` | Runs/replays post-deploy cross-contract role & market registration hooks | On-chain authorization state |
| `ctg generate --network testnet` | Generates typed Soroban contract clients per instance | `./sdk/bindings/<contractName>` |
| `ctg status --network testnet --strict` | Validates deployed contract hashes vs local WASM & binding freshness (`status === "fresh"`) | Clean table / JSON status |
| `ctg smoke --network testnet --source zekcap-deployer` | Executes declarative read-only RPC assertions | Verified wiring smoke pass |
| `ctg doctor --network testnet --source zekcap-deployer` | Verifies Node/Stellar CLI/Rust/config/identity/deploy/binding readiness | [evidence/ctg-doctor.md](./evidence/ctg-doctor.md) (`exit 1` first -> `exit 0` final) |
| `ctg upgrade <contract> --if-changed --no-build` | Not used: no ZekCap contract has an upgrade entry point, so a changed contract is deployed again | n/a |

---

## 4. Usage Metrics (`ctg`)

### 4.1 Startup Template & Project Initialization

- **Default template (`ctg init` / `react-vite-counter`) used?** No.
- **Minimal template (`ctg init --minimal`) used?** No for the protocol workspace; `ctg zk init --minimal` (`zk-starter` minimal scaffold) was initialized separately in a temporary directory only to evaluate `ctg zk build` and `ctg zk prove` (`FL-007` to `FL-009` in [CAATINGA_FRICTION_LOG.md](./CAATINGA_FRICTION_LOG.md), full logs in [evidence/ctg-zk-transcript.md](./evidence/ctg-zk-transcript.md)).
- **Actual startup structure:** Custom multi-contract Cargo workspace (`contracts/*`, `crates/*`) + Circom (`circuits/`) + Next.js 15 App Router monorepo (`apps/web/`) with a manually authored [caatinga.config.ts](../caatinga.config.ts) (`version: 2`, `bindingsOutput: "./sdk/bindings"`). `@caatinga/core@3.14.0` restricts `frontend.framework` to `"vite-react"` (`FL-004`), so Next.js imports the generated TypeScript bindings from `./sdk/bindings` and runtime manifests copied by `scripts/deploy.ts` into `apps/web/public/deployments/`.

### 4.2 Time to First `ctg deploy` & Redeploy Timings

- **First on-chain `ctg deploy`:** Landed on Stellar Testnet in **Ledger `6008478`** (`Upload WASM` tx `2aa0ea87178c64c73e3bb802c149dd42f72d6af3170c01d4c3b7eff43df60eec`) at **`2026-11-30T19:13:55Z`** (`2026-12-01 02:13:55 +0700`), followed by contract deployment in **Ledger `6008479`** (`8548f724799207eb708cab7991795d724fa0b5a1b8872a4993ec0afb65fca95e`), deploying M0 `zk-verifier` (`CCRCXMH5RJ6UOIQ37H6JDGZVBKUPNTN7YUVI3EOIJ2MB6ICZJP73H52W`), **63 minutes before the initial repository commit `6312acd`** (`2026-12-01 03:16:48 +0700`).
- **Pre-deploy steps before that first `ctg deploy`:** Exact per-minute wall-clock timer from directory creation to Ledger `6008478` was not logged; before `ctg deploy` succeeded on Testnet, the team checked `@caatinga/zk` curve rules (`FL-001`), created `caatinga.config.ts` (`FL-004`), ran initial `ctg doctor` (`exit 1` / `Status: blocked` due to missing `caatinga.artifacts.json`, `FL-002` + `FL-003`), generated the M0 verification key, and ran `ctg build`.
- **Current V1 + V3 clean-room deploy duration (machine-timed):** `scripts/deploy.ts --clean` completed in **`736,093 ms` (`12m 16s`)** end-to-end across all `21` contracts ([deployments/testnet/manifest.json](../deployments/testnet/manifest.json): first deploy `2026-12-06T08:56:16.277Z` through final manifest `2026-12-06T09:07:27.843Z`, including `ctg build`, `ctg deploy`, `scripts/seed-v3.ts`, `ctg wire`, `ctg generate`, `ctg status --strict`, and `ctg smoke`).

### 4.3 Pinned Toolchain Versions

| Component | Version Used | Verification Command / Source |
|---|---|---|
| `@caatinga/cli`, `@caatinga/core`, `@caatinga/client`, `@caatinga/zk` | `3.14.0` (`3.14.1` tested separately for `ctg zk`) | `ctg --version`, [package.json](../package.json) |
| `stellar` CLI | `30.0.1` (`stellar-xdr 30.0.0`) | `stellar --version` |
| `@stellar/stellar-sdk` | `17.4.0` | [package.json](../package.json) |
| `rustc` / target | `1.98.0 (88d9e12ae 2026-08-18)` / `wasm32v1-none` | [rust-toolchain.toml](../rust-toolchain.toml) |
| `soroban-sdk` / `soroban-poseidon` | `28.0.0` (Testnet protocol `30`) | [Cargo.toml](../Cargo.toml) |
| `Node.js` | `v22.13.1` | `node --version`, [ci.yml](../.github/workflows/ci.yml) |
| `circom` / `snarkjs` / `circomlib` / `circomlibjs` | `2.2.3` / `0.7.6` / `2.0.5` / `0.1.7` | [docs/TOOLCHAIN.md](./TOOLCHAIN.md), [package.json](../package.json) |
| `next` / `react` / `typescript` / `vitest` | `^15.3.0` / `^19.0.0` / `^5.7.2` / `^2.1.8` | [apps/web/package.json](../apps/web/package.json), [package.json](../package.json) |

### 4.4 Complete `ctg 3.14.0` Command Audit (22 Listed Commands)

All `22` subcommands exposed by `ctg --help` in `@caatinga/cli@3.14.0` (`21` active + `1` reserved):

| Category | Command | Status in ZekCap | Usage or Reason Ignored |
|---|---|---|---|
| Build & Compilation | `build` | **Used** | `ctg build` compiles all 13 Rust contract crates to `wasm32v1-none` ([scripts/deploy.ts](../scripts/deploy.ts), [Makefile](../Makefile)). |
| Deployment & Lifecycle | `deploy` | **Used** | `ctg deploy --network testnet --source zekcap-deployer` deploys all 21 instances in topological `dependsOn` order. |
| Deployment & Lifecycle | `wire` | **Used** | `ctg wire --network testnet --source zekcap-admin` executes `postDeploy` hooks and `postDeployRead` assertions on-chain. |
| Other Commands | `generate` | **Used** | `ctg generate --network testnet` generates typed Soroban TypeScript clients in `./sdk/bindings/*` for all 21 instances. |
| Status & Diagnostics | `doctor` | **Used** | `ctg doctor --network testnet --source zekcap-deployer`; first run exited `1` (`blocked`, `FL-002`), final run exited `0` (`ready`). See [evidence/ctg-doctor.md](./evidence/ctg-doctor.md). |
| Status & Diagnostics | `status` | **Used** | `ctg status --network testnet --strict` checks deployed hashes and binding freshness across all 21 contracts ([evidence/caatinga-status.md](./evidence/caatinga-status.md)). |
| Automation & CI | `smoke` | **Used** | `ctg smoke --network testnet --source zekcap-deployer` executes 8 read-only Testnet state checks (`smoke.reads`). |
| Status & Diagnostics | `version` | **Used** | Verified installed CLI `3.14.0` (`ctg --version` / `ctg version`). |
| Zero-Knowledge (ZK) | `zk` | **Evaluated, bypassed for BN254** | Executed `ctg zk init`, `ctg zk build` (`3.14.0` and `3.14.1`), and `ctg zk prove` in [evidence/ctg-zk-transcript.md](./evidence/ctg-zk-transcript.md); bypassed for ZekCap verifiers because `ctg zk` enforces `curve: "bls12381"` while ZekCap uses BN254 (`ADR 0001`, `FL-001`). |
| Deployment & Lifecycle | `upgrade` | **Evaluated, not used in deploys** | Tested `ctg upgrade --all` (`FL-006` error); implemented `--upgrade` loop in `scripts/deploy.ts`, unused in final deploys because immutable verifiers/markets have no `upgrade` entry point and redeploy via `--clean`. |
| Scaffolding & Setup | `init` | **Ignored** | Repo started from a multi-crate Cargo workspace + Next.js App Router monorepo instead of `react-vite-counter` (`FL-004`). |
| Scaffolding & Setup | `identity` | **Ignored** | `scripts/bootstrap.ts` generates/funds accounts via `stellar keys` + Horizon Friendbot; CI runs offline without exporting secret keys. |
| Deployment & Lifecycle | `rollback` | **Ignored** | Clean `--clean` Testnet redeploys and git-tracked [manifest.json](../deployments/testnet/manifest.json) replace logical JSON rollbacks. |
| Query & Execution | `dev` | **Ignored (reserved)** | Marked `Reserved - not available in pre-v1` in `ctg 3.14.0 --help`. |
| Query & Execution | `invoke` | **Ignored** | `scripts/seed*.ts` and scripts call `@stellar/stellar-sdk` / `stellar contract invoke` directly because CLI arg parsing treats `C...` IDs, booleans, and large BN254 scalars as aliases (`FL-005`, `FL-012`) and lacks batched Vec/Map struct construction. |
| Query & Execution | `read` | **Ignored** | Covered declaratively by `smoke.reads` (`ctg smoke`) and typed `./sdk/bindings/*` queries. |
| Query & Execution | `estimate` | **Ignored** | Resource CPU/memory/fee benchmarks are measured directly through Soroban RPC simulation in `scripts/benchmark.ts` and `scripts/benchmark-v3.ts`. |
| Status & Diagnostics | `migrate` | **Ignored** | Config started on schema `version: 2`; no legacy Caatinga v1 config existed to migrate. |
| Status & Diagnostics | `inspect` | **Ignored** | Replaced by `scripts/verify-artifacts.ts` validating SHA-256 WASM/circuit manifests and on-chain `vk_metadata` / proof domains. |
| Status & Diagnostics | `sync-env` | **Ignored** | `scripts/deploy.ts` copies `manifest.json` and `caatinga.artifacts.json` into `apps/web/public/deployments/` so Next.js fetches deployment addresses dynamically without `.env` edits per deploy. |
| Automation & CI | `regression` | **Ignored** | V3 requires running `scripts/seed-v3.ts` between `ctg deploy` and `ctg wire` (so `AssetRegistry` exists before `register_market`), plus custom proof-domain parity checks. |
| Automation & CI | `ci` | **Ignored** | `.github/workflows/ci.yml` executes offline Cargo, TypeScript, Next.js build, `--offline` artifact audit, and local HTTP `smoke-web.ts` without live Testnet RPC dependency or funded CI keys. |

For genuine Caatinga friction encountered during Windows + Testnet Protocol 30 integration (including BN254 `curve` restrictions in `@caatinga/zk` and `C...` StrKey alias resolution in `postDeploy`/`smoke.reads`), see [docs/CAATINGA_FRICTION_LOG.md](./CAATINGA_FRICTION_LOG.md).
