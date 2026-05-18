const core = require('@actions/core');
const fs = require('fs');
const path = require('path');
const Ajv = require('ajv');

// GSMA RCS validation rules
const VALIDATION_RULES = {
  contentMessage: { required: true, description: 'contentMessage wrapper must be present' },
  textMaxLength: 3072,
  titleMaxLength: 200,
  descriptionMaxLength: 2000,
  suggestionTextMaxLength: 25,
  postbackDataMaxLength: 200,
  maxSuggestionsPerMessage: 4,
  validCardOrientations: ['VERTICAL', 'HORIZONTAL'],
  validMediaHeights: ['SHORT', 'MEDIUM', 'TALL'],
  maxImageSizeMB: { JPEG: 3.5, PNG: 1 },
  requireHttps: true,
};

function validateTemplate(template, filename) {
  const errors = [];
  const warnings = [];

  // Check contentMessage wrapper
  if (!template.contentMessage) {
    errors.push('Missing contentMessage wrapper');
    return { valid: false, errors, warnings };
  }

  const msg = template.contentMessage;

  // Validate text
  if (msg.text && msg.text.length > VALIDATION_RULES.textMaxLength) {
    errors.push(`Text exceeds ${VALIDATION_RULES.textMaxLength} characters (${msg.text.length})`);
  }

  // Validate suggestions
  if (msg.suggestions) {
    if (msg.suggestions.length > VALIDATION_RULES.maxSuggestionsPerMessage) {
      errors.push(`Too many suggestions: ${msg.suggestions.length} (max ${VALIDATION_RULES.maxSuggestionsPerMessage})`);
    }
    msg.suggestions.forEach((s, i) => {
      if (s.reply && s.reply.displayText && s.reply.displayText.length > VALIDATION_RULES.suggestionTextMaxLength) {
        errors.push(`Suggestion ${i}: displayText exceeds ${VALIDATION_RULES.suggestionTextMaxLength} chars`);
      }
      if (s.postbackData && s.postbackData.length > VALIDATION_RULES.postbackDataMaxLength) {
        errors.push(`Suggestion ${i}: postbackData exceeds ${VALIDATION_RULES.postbackDataMaxLength} chars`);
      }
    });
  }

  // Validate rich card
  if (msg.richCard) {
    const card = msg.richCard.standaloneCard || msg.richCard.carouselCard;
    if (card) {
      if (card.cardOrientation && !VALIDATION_RULES.validCardOrientations.includes(card.cardOrientation)) {
        errors.push(`Invalid cardOrientation: ${card.cardOrientation}`);
      }
      if (card.media && card.media.height && !VALIDATION_RULES.validMediaHeights.includes(card.media.height)) {
        errors.push(`Invalid media height: ${card.media.height}`);
      }
      if (card.title && card.title.length > VALIDATION_RULES.titleMaxLength) {
        errors.push(`Title exceeds ${VALIDATION_RULES.titleMaxLength} chars`);
      }
      if (card.description && card.description.length > VALIDATION_RULES.descriptionMaxLength) {
        errors.push(`Description exceeds ${VALIDATION_RULES.descriptionMaxLength} chars`);
      }
      if (card.media && card.media.fileUrl) {
        if (!card.media.fileUrl.startsWith('https://')) {
          errors.push(`Media URL must use HTTPS: ${card.media.fileUrl}`);
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

async function run() {
  try {
    const templatePath = core.getInput('template-path') || '.';
    const strict = core.getInput('strict') === 'true';
    const checkUrls = core.getInput('check-urls') === 'true';

    let validCount = 0;
    let invalidCount = 0;
    const results = [];

    const stat = fs.statSync(templatePath);
    const files = stat.isDirectory()
      ? fs.readdirSync(templatePath).filter(f => f.endsWith('.json')).map(f => path.join(templatePath, f))
      : [templatePath];

    for (const file of files) {
      const filename = path.basename(file);
      try {
        const content = fs.readFileSync(file, 'utf8');
        const template = JSON.parse(content);
        const result = validateTemplate(template, filename);
        result.file = filename;

        if (result.valid) {
          validCount++;
          core.info(`✅ ${filename}: Valid`);
        } else {
          invalidCount++;
          core.error(`❌ ${filename}: ${result.errors.join(', ')}`);
        }

        if (strict && result.warnings.length > 0) {
          invalidCount++;
          validCount--;
          result.valid = false;
        }

        results.push(result);
      } catch (e) {
        invalidCount++;
        results.push({ file: filename, valid: false, errors: [`Parse error: ${e.message}`], warnings: [] });
        core.error(`❌ ${filename}: Parse error - ${e.message}`);
      }
    }

    core.setOutput('valid-count', validCount.toString());
    core.setOutput('invalid-count', invalidCount.toString());
    core.setOutput('results', JSON.stringify(results));

    if (invalidCount > 0) {
      core.setFailed(`Validation failed: ${invalidCount} invalid template(s)`);
    } else {
      core.info(`All ${validCount} template(s) valid!`);
    }
  } catch (error) {
    core.setFailed(`Action failed: ${error.message}`);
  }
}

run();