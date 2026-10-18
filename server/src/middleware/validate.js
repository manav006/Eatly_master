import { ApiError } from '../utils/ApiError.js';

export function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const issue = result.error.issues[0];
      const where = issue.path.length ? issue.path.join('.') : source;
      return next(new ApiError(400, 'VALIDATION_ERROR', `${where}: ${issue.message}`));
    }
    req[source] = result.data;
    return next();
  };
}

export default validate;
