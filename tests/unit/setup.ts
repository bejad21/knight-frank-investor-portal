// The app loads its listings from the database; the unit tests load the same listings from the sample file.
import { loadCatalog } from '../../src/lib/domain';
import sample from '../../src/data/sample.json';
import type { SampleData } from '../../src/lib/types';

loadCatalog(sample as unknown as SampleData);
