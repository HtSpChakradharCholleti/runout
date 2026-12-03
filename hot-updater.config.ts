import type { Bundle } from "@hot-updater/core"
import { expo } from "@hot-updater/expo"
import type { DatabasePlugin, StoragePlugin } from "@hot-updater/plugin-core"
import fs from "fs/promises"
import { defineConfig } from "hot-updater"
import path from "path"

/**
 * Custom database plugin that writes bundle metadata to
 * `.hot-updater/output/bundle/<platform>.json` so CI can upload directly to S3.
 */
const jsonOutputDatabase = (): DatabasePlugin => {
  let pendingBundle: Bundle | null = null

  return {
    name: "json-output",

    async getChannels() {
      return []
    },

    async getBundleById() {
      return null
    },

    async getBundles() {
      return {
        data: [],
        pagination: {
          total: 0,
          hasNextPage: false,
          hasPreviousPage: false,
          currentPage: 1,
          totalPages: 0,
        },
      }
    },

    async updateBundle() {
      // No-op: metadata is managed in S3 update.json by CI
    },

    async appendBundle(bundle: Bundle) {
      pendingBundle = bundle
    },

    async commitBundle() {
      if (!pendingBundle) return

      const outputPath = path.join(
        process.cwd(),
        `.hot-updater/output/bundle/${pendingBundle.platform}.json`,
      )
      await fs.mkdir(path.dirname(outputPath), { recursive: true })
      await fs.writeFile(outputPath, JSON.stringify(pendingBundle, null, 2))

      console.log(`\n✅ Bundle metadata written to: ${outputPath}`)
      pendingBundle = null
    },

    async deleteBundle() {
      // No-op
    },
  }
}

/**
 * Dummy storage plugin — CI handles the actual upload to self-hosted S3.
 */
const localStorage = (): StoragePlugin => ({
  name: "local",
  async upload(_bundleId: string, bundlePath: string) {
    console.log(`Bundle ready at: ${bundlePath}`)
    return {
      storageUri: `file://${bundlePath}`,
    }
  },
  // @ts-expect-error onUnmount is optional at runtime
  async onUnmount() {},
})

export default defineConfig({
  build: expo(),
  storage: localStorage,
  database: jsonOutputDatabase,
  updateStrategy: "appVersion",
  signing: { enabled: false, privateKeyPath: "./keys/private-key.pem" },
})
