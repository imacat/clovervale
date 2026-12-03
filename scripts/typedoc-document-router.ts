// The Clovervale project.
// Copyright 2026 imacat.
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.
//
// Authors:
//   imacat@mail.imacat.idv.tw (imacat), 2026/12/3
// AI assistance: Claude Code (Anthropic)

/**
 * @module scripts/typedoc-document-router A TypeDoc plugin that names the
 *   pages of project documents after their source files.
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { Application, KindRouter } from 'typedoc';
import type { NormalizedPath, Reflection } from 'typedoc';

/** The name of the router, as the value of the `router` option. */
const ROUTER_NAME = 'document-file';

/** The directory of the project documents. */
const DOCUMENT_DIR: string = fileURLToPath(
  new URL('../docs/', import.meta.url),
);

/** The language suffix and the extension of a document file. */
const SUFFIX_PATTERN = /(\.[a-z]{2}(-[A-Z]{2})?)?\.[^./]+$/;

/**
 * A router that names the page of each project document after the path of
 * its source file under the document directory, without the language
 * suffix and the extension, so that `docs/deploy.md` and
 * `docs/deploy.zh-TW.md` both become `documents/deploy.html`, and
 * `docs/a/b.zh-TW.md` becomes `documents/a/b.html`.  Other pages are named
 * as by the kind router.
 */
class DocumentFileRouter extends KindRouter {
  /**
   * Returns the base name of the page of a reflection.
   *
   * @param {Reflection} reflection - The reflection to name the page of.
   * @returns {string} The base name of the page.
   */
  protected override getIdealBaseName(reflection: Reflection): string {
    const source: NormalizedPath | undefined = reflection.isDocument()
      ? reflection.project.files.getReflectionPath(reflection)
      : undefined;
    if (source === undefined) {
      return super.getIdealBaseName(reflection);
    }
    const name: string = path
      .relative(DOCUMENT_DIR, source)
      .split(path.sep)
      .join('/')
      .replace(SUFFIX_PATTERN, '');
    return `documents/${name}`;
  }
}

/**
 * Registers the plugin with TypeDoc.
 *
 * @param {Application} app - The TypeDoc application.
 */
export function load(app: Application): void {
  app.renderer.defineRouter(ROUTER_NAME, DocumentFileRouter);
}
