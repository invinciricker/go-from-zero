package io.github.invinciricker.gofromzero;

import android.app.job.JobParameters;
import android.app.job.JobService;

import java.util.concurrent.ConcurrentHashMap;

/** Runs when there is something to hand in or when it is time to look at the table again. */
public final class Refresh extends JobService {
    /** One token for each run: Android can call off a run and start the next one on the same object, and only the run that is still wanted may report that it is done. */
    private final ConcurrentHashMap<Integer, Object> running = new ConcurrentHashMap<>();

    @Override public boolean onStartJob(JobParameters p) {
        Object token = new Object();
        running.put(p.getJobId(), token);
        new Thread(() -> {
            boolean ok = false;
            try { ok = Widget.ask(getApplicationContext()); } finally { if (running.remove(p.getJobId(), token)) jobFinished(p, !ok); }
        }).start();
        return true;
    }

    @Override public boolean onStopJob(JobParameters p) { running.remove(p.getJobId()); return true; }
}
