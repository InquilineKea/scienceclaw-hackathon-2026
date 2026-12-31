# Architecture-dependent load transfer in damageable fibrous networks: controlled simulations and conditional tests against collagen-gel deformation

**Evidence-graded working manuscript outline, not a peer-reviewed or completed biological paper.**

## Draft abstract

Which spectral and geometric descriptors of a flexible network generalize beyond the architecture and loading conditions on which they were fitted? A motivating puzzle is that many load-bearing networks can retain an initial effective stiffness while losing capacity for redistribution, slipping or recovery. We investigate these questions using dimensionless, architected and damageable lattice models, coupled rotational-particle bundles, composite and adhesive-junction networks, and conditional comparisons with measured collagen-gel fields. At equal node/edge/material budget, directional stiffness and work-to-operational-stop depend strongly on architecture and supports. In selective-relaxation models, matching initial stiffness does not make normalized retention identical; the architecture effect disappears under homogeneous scalar relaxation. A seven-trajectory rotational bundle experiment illustrates how link strength, damping, friction and loading rate alter grip force, slip and rupture. On an adaptively reused experimental displacement field with supplied boundaries, the predesignated combined continuum surrogate reduced equal-octant vector MSE by 28.58% relative to harmonic interpolation; compression softening alone had the lowest descriptive MSE, while sliding-only was worse. Spectral and combined features performed substantially worse on unseen architecture families than held seeds. These are engineering-model observations and conditional field predictions, not evidence of tissue-specific toughness or age-related chemistry. Molecular constrained-deformation experiments found distinct, conformation-dependent axial and rotational responses (94/96 dry fits), and all five admitted dry mixed-coordinate pairs showed a sign change in normalized coupling under the specified angle convention. Separate hydrated molecular transfer studies failed their admissibility gates (0/3 paired laws and 0/36 stiffness estimates), so those dry laws cannot be assumed to represent collagen in water. We therefore propose a stage-gated two-way program linking measured structure and independently validated mechanics to chemically specified collagen fibrils, rather than interpreting generic network springs as biochemical crosslinks.

## Manuscript structure

### 1. Introduction — architecture before chemistry

The central question is which spectral and geometric descriptors transfer between mechanically distinct flexible-network families, especially when loading, supports, size and constitutive laws change. Collagen is a stringent downstream application, not a required starting constraint. The working hypothesis is that geometry and support-aware mechanical modes combined with dimensionless local-law ratios generalize better than pure graph spectra. Test whole-family, load, size and law holdouts against simple baseline models, with failures and censored endpoints retained. The existing held-seed versus held-family result (R² 0.802 versus −0.570) is a counterexample to easy transfer, not evidence for the proposed hypothesis. Relate this to the Buehler/Depalle bottom-up structure–property program and Gräter ColBuilder/Martini; avoid claiming a reproduction or novelty of the general physics. [Full motivation and falsification criteria](https://inquilinekea.github.io/scienceclaw-hackathon-2026/research-run-evidence.html#transfer-hypothesis). [H100 campaign evidence](https://inquilinekea.github.io/scienceclaw-hackathon-2026/research-run-evidence.html#h100-achievements).

### 2. Methods — an explicit hierarchy of models

Present the 36-node 82-edge nonlinear fibrous lattice with fixed solid budget, geometry/edge scores, selected bending hinges, toy crimp and compression, imposed fracture and support. Distinguish periodic relaxational networks, rotational bonded-particle bundle, two-network composites, synthetic 3D adhesive adapters, Voronoi, pressure-coupled and measured continuum models. Include actual equations, normalized units, failure-stop definitions and artificial collapse flags. Separate measured fields from model coefficients.

### 3. Results I — architecture and boundary mechanics

Lead with matched-budget anisotropy, X versus Y, and clamped versus free body-force pulse. Show aligned, modular and bottleneck examples avoiding collapse penalty; report censoring of transverse runs. Test graph λ₂, weighted spectra, support-aware mechanical Hessian and orientation; show predictor correlations depend on load. The new analytic rest-Hessian projection reproduces 252 fixed-perimeter initial secant probes (median relative error 0.07910%) without refitting. Compare affine stiffness and the mode-by-mode nonaffine correction; no independent validation or fracture transfer is implied. Highlight aligned seed 17 as an extreme connectivity construction (71 within-row, 11 between-row; three single-edge row cuts), and distinguish orientation from transverse connectivity. [Mode transfer analysis](https://inquilinekea.github.io/scienceclaw-hackathon-2026/spectral-mode-transfer.html) · [Connectivity audit](https://inquilinekea.github.io/scienceclaw-hackathon-2026/network-connectivity-audit.html). Include failure of universal clustering hypothesis and graph/topology confounds.

### 4. Results II — constitutive heterogeneity and dynamics

Selective relaxation at matched initial stiffness versus exact homogeneous null; rotational bundle link-force/slip/work and timestep/rate controls; composite and adapter architecture versus interfacial law. Describe counts with effective independent seeds (not separate biological samples), uncertainty, failure/censoring and numerical qualification. Compare dimensions and limits; avoid native elastin/decorin/fibronectin affinity claims.

### 5. Results III — empirical comparison and numerical exclusions

Lead with all five conditional Pos008 error models including harmonic baseline and primary combined candidate; adaptive reuse and supplied boundaries clearly disclosed; separate bulk rheology and spatial validation. Report 0/80 strict 3D refinement result, terminal work-balance nuance, and actual spatial/measurement limitations. Propose truly blind validation; current finding is candidate generation, not generalization.

### 6. Molecular mechanics results and transfer gates

Treat molecular mechanics as a results section, not just a limitation: 94/96 dry separate-coordinate fits accepted, individual axial ratios 0.27–2.42 and rotational ratios 0.47–4.50; all five admitted dry mixed-coordinate pairs reversed normalized stretch–rotation coupling sign under the defined angle convention. In contrast, none of three hydrated pairs qualified despite 78 state checks, and none of 36 later hydrated stiffness estimates qualified (216 downstream exclusions). Report the fixed-coordinate solvent numerical repair separately from a relaxed material law. Include the Hyp pucker population and kinetics discrepancy, PPG9 replica baseline, and four minimized native/AGE constructs with blocked loading. These outcomes identify which local laws merit transfer testing; they cannot establish collagen-fibril stiffness or a chemistry ranking. [Full quantitative molecular results](https://inquilinekea.github.io/scienceclaw-hackathon-2026/research-run-evidence.html#molecular-mechanics-results). No chemistry ranking or biological causation.

### 7. Discussion — what transfers to real engineering, and what doesn't

Mechanics insight: architecture, support and force-law choices matter together; spectral gap alone is not rigidity; same initial modulus does not constrain internal dynamics; finite attachment and hydration/drainage matter. Discuss known physics and what controls add, rather than calling familiar behaviors discoveries. Explicitly distinguish engineering design hypotheses from quantitative collagen or aging claims.

### 8. Prospective protocol and agent collaboration

Explain independent structure/imaging/data and numerical reviewers, model contracts, blind custody, active learning under matched compute budget, failure/censor retention and external-validation requirement. Present a staged program rather than claim that the swarm already exceeded single-agent performance.

### Data and code availability

Link public data release, machine-readable catalog, research-decision excerpts and reproducibility repository. 19 selected archives, 19,423 records; no local paths; raw export limitations explicitly recorded. Use original model hashes and reconstructable scientific parameter coordinates. No new experiments completed in editorial rewrite.

## Figure sequence

- **Figure 1: Architecture and boundary conditions.** Fracture Atlas seven motifs, same-budget geometry, strut/hinge law, X/Y grip and free/clamped pulse schematic; show what was actually simulated. [Existing evidence](https://inquilinekea.github.io/scienceclaw-hackathon-2026/index.html#fracture-atlas)
- **Figure 2: Spectral description versus response.** Recovered median work/stiffness, graph and mechanical predictor correlations by load; topology and geometry confounds and censoring visible. [Existing evidence](https://inquilinekea.github.io/scienceclaw-hackathon-2026/research-run-evidence.html#engineering)
- **Figure 3: Constitutive controls.** Matched-stiffness selective relaxation and homogeneous-null, actual stored rotational-bundle trajectories and rate/timestep controls. [Existing evidence](https://inquilinekea.github.io/scienceclaw-hackathon-2026/research-run-evidence.html#mechanisms)
- **Figure 4: Composite architecture versus hypothetical interface law.** Compare matched architectures in the 720-case and 3D 1,088-attempt studies; retain failures and unresolved endpoints. [Existing evidence](https://inquilinekea.github.io/scienceclaw-hackathon-2026/research-run-evidence.html#adapters)
- **Figure 5: Empirical conditional test.** Measured image-derived field, harmonic, control, compression-only, sliding-only, combined; predesignated family and adaptively reused field. [Existing evidence](https://inquilinekea.github.io/scienceclaw-hackathon-2026/nonlinear-3d/)
- **Figure 6: Transfer failed; next validation gate.** Molecular structures and QC, 0/3 and 0/36 results and independent real-geometry/chemistry paths. Do not draw chemical causal edges through a failed gate. [Existing evidence](https://inquilinekea.github.io/scienceclaw-hackathon-2026/research-run-evidence.html#biological)

## Sources and evidence

- [Research casebook](https://inquilinekea.github.io/scienceclaw-hackathon-2026/research-run-evidence.html)
- [Data release](https://github.com/InquilineKea/scienceclaw-hackathon-2026/releases/tag/scienceclaw-recovered-run-data-20261231)
- [Depalle 2015](https://pubmed.ncbi.nlm.nih.gov/25153614/), [ColBuilder 2025](https://pubmed.ncbi.nlm.nih.gov/40323309/), [Martini 3 collagen](https://pubmed.ncbi.nlm.nih.gov/41074457/), [ColBuilder AGE extension 2026](https://pubmed.ncbi.nlm.nih.gov/42334941/), [real collagen gel displacement study](https://www.nature.com/articles/s41567-024-02632-8).
