# Arabic 3D RAG Explainer — Project Plan

## Goal

Create a standalone, guided 3D experience that explains how a Retrieval-Augmented Generation (RAG) system works. The experience starts with a sealed black box, then zooms in to reveal the pipeline and its technical details in Modern Standard Arabic.

This is a new project in `D:\my_project\rag-3d-explainer`. Keep it independent of the existing Eiffel Tower project.

## Prompting approach

- **Role prompting:** Ask the model to act as a RAG systems architect and Arabic technical educator.
- **Task decomposition:** Explain the system as discrete stages, with indexing separated from question-time retrieval and generation.
- **Structured reasoning:** Request concise, checkable explanations of each stage's input, operation, and output. Ask the model to distinguish common design choices from requirements, identify uncertainty, and mention limitations. Do not request private chain-of-thought; provide a brief rationale or verification summary instead.

### Content prompt template

> Act as a RAG systems architect and Arabic technical educator. Explain the pipeline in Modern Standard Arabic, one stage at a time. For each stage, describe its input, operation, output, and important design trade-offs. Distinguish required concepts from common implementation choices, and identify limitations or failure modes. Keep the explanation technically accurate and suitable for an interactive 3D walkthrough. Provide concise rationale and verification notes, not hidden chain-of-thought.

## Experience outline

1. **The black box — overview**
   - Introduce RAG as retrieval combined with language generation.
   - Explain that RAG supplies external context to a model; it does not necessarily retrain the model.
2. **Document preparation**
   - Show ingestion, text extraction, cleaning, chunking, overlap, and metadata.
   - Explain how chunk size and boundaries affect retrieval quality.
3. **Embeddings**
   - Visualize text being represented as a dense vector.
   - Explain semantic similarity and the need for compatible query/document embeddings.
4. **Vector storage and indexing**
   - Show vectors stored alongside their text and metadata.
   - Introduce similarity metrics and approximate nearest-neighbour indexes as implementation choices.
5. **Query and retrieval**
   - Show a user query being embedded and compared with indexed vectors.
   - Explain Top-K, metadata filters, reranking, and the trade-off between relevance and context size.
6. **Grounded generation**
   - Show retrieved passages entering the language model's context.
   - Explain prompt construction, source citations, and why RAG does not guarantee a correct answer.

## Implementation phases

### Phase 1 — Project foundation

- Initialize a standalone Vite and Three.js application in this folder.
- Establish Arabic right-to-left layout, typography, and responsive page structure.
- Add basic run/build instructions.

### Phase 2 — 3D visual prototype

- Create the initial sealed black-box scene.
- Build reusable visual elements for documents, chunks, vectors, a vector index, retrieval matches, and the language-model stage.
- Add camera movement and transitions that reveal each stage progressively.

### Phase 3 — Arabic walkthrough and controls

- Add the six-stage Arabic narrative and technical notes.
- Add guided next/back controls, stage progress, and navigation to a selected stage.
- Keep technical descriptions synchronized with the currently visible 3D scene.

### Phase 4 — Quality and verification

- Verify the development server and production build.
- Check navigation and scene transitions, including restarting the walkthrough.
- Test desktop and mobile layouts, Arabic text direction, keyboard access, and reduced-motion behavior.
- Confirm that rendering failures are reported clearly and that the experience does not imply RAG guarantees factual accuracy.

## Acceptance criteria

- The new application runs independently from the Eiffel Tower project.
- The default interface and walkthrough content are in Arabic and render right-to-left.
- Visitors can progress through all six stages and revisit earlier stages.
- Each stage has a corresponding visual focus and a technically accurate explanation.
- The experience works at desktop and mobile viewport sizes, and the production build completes successfully.

## Not in scope for the first version

- Connecting to a live LLM, embedding service, or vector database.
- Uploading or indexing user documents.
- Claiming that the demonstration's illustrative 3D visuals perform real retrieval.
