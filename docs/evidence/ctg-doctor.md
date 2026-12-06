# ctg doctor Execution Evidence (First and Final)

Output and exit status of `ctg doctor` on both the initial workspace bring-up and the final Testnet deployment state.

Command:

```powershell
ctg doctor --network testnet --source zekcap-deployer
```

Environment: Windows (`win32 x64`), Node.js `22.13.1`, `@caatinga/cli` `3.14.0`, Stellar CLI `30.0.1`, `rustc 1.98.0 (88d9e12ae 2026-08-18)`, `wasm32v1-none`.

## 1. First Execution (2026-12-01, pre-deploy M0 workspace)

- **Exit code:** `1`
- **Status reported:** `Status: blocked`
- **Diagnostics recorded in [CAATINGA_FRICTION_LOG.md](../CAATINGA_FRICTION_LOG.md) (`FL-002`, `FL-003`, `FL-004`):**
  1. **Missing `caatinga.artifacts.json` (`FL-002`):** Before the first `ctg deploy`, no artifacts file existed yet. `ctg doctor` flagged the missing file as a hard blocker and exited with code `1` (`Status: blocked`).
  2. **Workspace dependency lookup miss (`FL-003`):** Contract crates declare `soroban-sdk = { workspace = true }` via root `Cargo.toml`, so `ctg doctor` reported `(not found in contracts\<dir>\Cargo.toml)` for every configured contract.
  3. **Newer CLI and SDK warnings (`FL-004`):** `STELLAR_CLI_UNTESTED_VERSION` (`30.0.1` vs last-tested `28.0.0`) and `STELLAR_SDK_UNTESTED_VERSION` (`17.4.0` vs last-tested `16.0.1`).
- **Resolution:** Built the M0 `zk-verifier` WASM with `ctg build` and ran the first `ctg deploy --network testnet --source zekcap-deployer` (tx `2aa0ea87...` / `8548f724...`, Ledger `6008478` / `6008479` at `2026-11-30T19:13:55Z`). That generated `caatinga.artifacts.json` and cleared `FL-002`. Raw stdout from the 2026-12-01 terminal session was not captured to a separate log file; the recurring `FL-003` and `FL-004` messages remain identical in section 2 below.

## 2. Final Execution (2026-12-06 UTC / 2026-12-07 +0700, 21 Testnet contracts)

- **Exit code:** `0`
- **Status reported:** `Status: ready`
- **Summary:** Toolchain checks passed (`Node.js 22.13.1`, `Stellar CLI 30.0.1`, `@stellar/stellar-sdk 17.4.0`, `rustc 1.98.0`, `wasm32v1-none`), `caatinga.config.ts`, `caatinga.artifacts.json`, `testnet`, and `zekcap-deployer` found, all `21/21` contract deployments matched Testnet, and all `21/21` generated binding sets reported `bindings fresh`.

Raw unedited output:

```text
ℹ Caatinga Doctor

Warning: Stellar CLI 30.0.1 is newer than the last-tested 28.0.0; proceeding without compatibility guarantees.
  Pin Stellar CLI to the last-tested version, or update Caatinga after re-running the parser fixtures.
ℹ ✓ Node.js 22.13.1
ℹ ✓ Stellar CLI 30.0.1 (1 warning)
ℹ   ! STELLAR_CLI_UNTESTED_VERSION: Stellar CLI 30.0.1 is newer than the last-tested 28.0.0; proceeding without compatibility guarantees.
ℹ ✓ @stellar/stellar-sdk 17.4.0 (1 warning)
ℹ   ! STELLAR_SDK_UNTESTED_VERSION: @stellar/stellar-sdk 17.4.0 is newer than the last-tested 16.0.1; binding output may differ.
ℹ ✓ rustc 1.98.0 (88d9e12ae 2026-08-18)
ℹ ✓ wasm32v1-none target installed
ℹ ✓ Project dependencies installed
ℹ ✓ caatinga.config.ts found
ℹ ✓ caatinga.artifacts.json found
ℹ ✓ network testnet found
ℹ ✓ source identity zekcap-deployer found

⚠ Running @caatinga/cli 3.14.0, but the 'latest' npm tag is 3.14.1 — update with: npm install -g @caatinga/cli@latest

ℹ Network: testnet (flag)

ℹ Deploy coverage (testnet):
ℹ ✓ credentialRegistry — CCSB3TKQKBRO6S3AIXPZGMY4EG6KS2WPFAJZOFEWJIEI42ZXB3XLPOUJ
ℹ ✓ policyRegistry — CDUXJDBSE4CW6JGR22OO7PYCH3G73TR4PTE4MTQDFCOYDIWSVVR4DUB7
ℹ ✓ zkVerifier — CC5CSTFLHXCTOGTAYFIEPXZGLQBQJEHWUOYGIVTNFCF6RJSCMPLQF6VF
ℹ ✓ creditController — CAHXZRCXURDDZPZNPRMFLFH6C7MBXW3IX56PWG7I6P2QRTJBDKQ7WYSU
ℹ ✓ marketA — CBQI2CIAFBPE6Q6TO4NLWI2IRKD4SS7MKITQAPGQBRZMISSAH7DCDFCS
ℹ ✓ marketB — CAPJCQW7ZYZ4FHOLLMFB3IS34F422LALMOPWGWVKFZA3YWVTSXX2IMHT
ℹ ✓ xlmMarketQ — CAPG7ZCAHORTTJVM7NE6IH7LN3GH2KM7HGOAWJGRH5DB7WJOKJ5D34PZ
ℹ ✓ xlmMarketO — CBM7ZBYBCROGRS37475BOJVMY3H3NDAJ2TJULODG34WEN62I4JGDL27M
ℹ ✓ assetRegistry — CD37RKV52XEFQUZG5ELQLZAWCUCH5RCRLY4RY3ET4H5HI4YXG44R7XQG
ℹ ✓ oracleRouter — CDZFPVLB6UB5ZA56T5UQIPA3MW3WCDD52O35UQAKMXZRLMVJXD6TXKCV
ℹ ✓ tierPolicyRegistry — CB32RJVZA7ORTU3OP7HIGZ4TTORV6SQXJFZST2RHEMJNUX3H2452LK66
ℹ ✓ zkVerifierV3 — CD6V5JVTVBFWAW66FVV2J6443TT7ZZLM5HIQS354IIXJAKSRXXVMNG7X
ℹ ✓ creditControllerV3 — CB3RW7J5Y5BKENJMMUCN4Q4WHWKS4VAT4A6DNIQHOKQUXPEEOO5JJFDO
ℹ ✓ vaultUsdc — CDNURG3CHG4JOVYMWWQDI4EEJSR4AZ5HONCVWURV7OL4LN2PEYLSONK3
ℹ ✓ vaultEurc — CA4DC3J2JX4HRN52Z65UBJRGOGBB7MMVDQKWOA4DVGYCV25FAPWOEC3L
ℹ ✓ vaultUsdt0 — CB5FAZJI7AV4XSJOFHMWTN5K5JRETKK6WWLMTQRDGCGKF3EWZKE66EP7
ℹ ✓ vaultEth — CBEVYHCZYDZRYL7FLJ6M7WLEMDBEIVRCYPP36ENL6P4PKRBEKRNTQIQC
ℹ ✓ marketV3Usdc — CAIHSE7NFKFLWAICUUIXL5SME6X4DYDX5R3R5UGCDIOHWPPQFBDTI5BK
ℹ ✓ marketV3Eurc — CBBE2AMYOFDKQNY2LDMOIMFVN6LNYWU2E3WYDCCVHP5PT7XD4F56GXUT
ℹ ✓ marketV3Usdt0 — CB5CGR52ZJQJNZOB7AIC7SPLO6C3KPPKZQDYD2L6LRBK6DS7LA2LPHNH
ℹ ✓ marketV3Eth — CCFVPITFYGFNJYR2FV6YLATML6WC5ZXRRUYHVG47BNSACZFB65BICNJ4

ℹ Bindings (testnet):
ℹ ✓ credentialRegistry — bindings fresh
ℹ ✓ policyRegistry — bindings fresh
ℹ ✓ zkVerifier — bindings fresh
ℹ ✓ creditController — bindings fresh
ℹ ✓ marketA — bindings fresh
ℹ ✓ marketB — bindings fresh
ℹ ✓ xlmMarketQ — bindings fresh
ℹ ✓ xlmMarketO — bindings fresh
ℹ ✓ assetRegistry — bindings fresh
ℹ ✓ oracleRouter — bindings fresh
ℹ ✓ tierPolicyRegistry — bindings fresh
ℹ ✓ zkVerifierV3 — bindings fresh
ℹ ✓ creditControllerV3 — bindings fresh
ℹ ✓ vaultUsdc — bindings fresh
ℹ ✓ vaultEurc — bindings fresh
ℹ ✓ vaultUsdt0 — bindings fresh
ℹ ✓ vaultEth — bindings fresh
ℹ ✓ marketV3Usdc — bindings fresh
ℹ ✓ marketV3Eurc — bindings fresh
ℹ ✓ marketV3Usdt0 — bindings fresh
ℹ ✓ marketV3Eth — bindings fresh

ℹ Version matrix (minimum):
ℹ   Stellar CLI: >= 23 (28 recommended)
ℹ   @stellar/stellar-sdk: >= 13
ℹ   soroban-sdk (from contract Cargo.toml):
ℹ     credentialRegistry: (not found in contracts\credential-registry\Cargo.toml)
ℹ     policyRegistry: (not found in contracts\policy-registry\Cargo.toml)
ℹ     zkVerifier: (not found in contracts\zk-verifier\Cargo.toml)
ℹ     creditController: (not found in contracts\credit-controller\Cargo.toml)
ℹ     marketA: (not found in contracts\lending-market\Cargo.toml)
ℹ     marketB: (not found in contracts\lending-market\Cargo.toml)
ℹ     xlmMarketQ: (not found in contracts\xlm-market\Cargo.toml)
ℹ     xlmMarketO: (not found in contracts\xlm-market\Cargo.toml)
ℹ     assetRegistry: (not found in contracts\asset-registry\Cargo.toml)
ℹ     oracleRouter: (not found in contracts\oracle-router\Cargo.toml)
ℹ     tierPolicyRegistry: (not found in contracts\tier-policy-registry\Cargo.toml)
ℹ     zkVerifierV3: (not found in contracts\zk-verifier-v3\Cargo.toml)
ℹ     creditControllerV3: (not found in contracts\credit-controller-v3\Cargo.toml)
ℹ     vaultUsdc: (not found in contracts\lending-vault\Cargo.toml)
ℹ     vaultEurc: (not found in contracts\lending-vault\Cargo.toml)
ℹ     vaultUsdt0: (not found in contracts\lending-vault\Cargo.toml)
ℹ     vaultEth: (not found in contracts\lending-vault\Cargo.toml)
ℹ     marketV3Usdc: (not found in contracts\lending-market-v3\Cargo.toml)
ℹ     marketV3Eurc: (not found in contracts\lending-market-v3\Cargo.toml)
ℹ     marketV3Usdt0: (not found in contracts\lending-market-v3\Cargo.toml)
ℹ     marketV3Eth: (not found in contracts\lending-market-v3\Cargo.toml)

ℹ Status: ready
ℹ Production checklist: docs/production-readiness.md
ℹ Known networks: testnet, mainnet
```

Exit code: `0`
