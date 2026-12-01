// npm run reset:index - drop and recreate the "applications" index (then run reindex:apps).
import { opensearch, APPLICATIONS_INDEX, INDEX_BODY } from "./opensearch.js";
import { logger } from "../utils/logger.js";

try {
    if ((await opensearch.indices.exists({ index: APPLICATIONS_INDEX })).body) {
        await opensearch.indices.delete({ index: APPLICATIONS_INDEX });
        logger.info(`Deleted OpenSearch index "${APPLICATIONS_INDEX}"`);
    }
    await opensearch.indices.create({ index: APPLICATIONS_INDEX, body: INDEX_BODY });
    logger.info(`Created OpenSearch index "${APPLICATIONS_INDEX}"`);
    process.exit(0);
} catch (err) {
    logger.error(`Failed to reset OpenSearch index: ${err.message}`);
    process.exit(1);
}
