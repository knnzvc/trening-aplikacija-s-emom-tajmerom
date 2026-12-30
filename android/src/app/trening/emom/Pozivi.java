package app.trening.emom;

import android.net.Uri;
import android.telecom.Call;
import android.telecom.CallScreeningService;

/** Dok trening traje, odbija dolazne pozive. Poziv ostaje u spisku poziva na telefonu. Radi od Androida 10. */
public class Pozivi extends CallScreeningService {
    @Override public void onScreenCall(Call.Details d) {
        boolean odbij = d.getCallDirection() == Call.Details.DIRECTION_INCOMING && Mir.odbija(this);
        respondToCall(d, new CallResponse.Builder().setDisallowCall(odbij).setRejectCall(odbij).setSkipCallLog(false).setSkipNotification(false).build());
        if (!odbij) return;
        Uri h = d.getHandle();
        String broj = h != null && "tel".equals(h.getScheme()) ? h.getSchemeSpecificPart() : "";
        Mir.odbijen(getApplicationContext(), broj == null ? "" : broj);
    }
}
