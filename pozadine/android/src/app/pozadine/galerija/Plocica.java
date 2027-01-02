package app.pozadine.galerija;

import android.service.quicksettings.*;

/** Dugme „Sljedeća pozadina“ među brzim prekidačima (ispod obavještenja). */
public class Plocica extends TileService {
    @Override public void onStartListening() {
        Tile t = getQsTile();
        if (t != null) { t.setState(Tile.STATE_INACTIVE); t.updateTile(); }
    }
    @Override public void onClick() { Mjenjac.od(this).sljedeca(); }
}
